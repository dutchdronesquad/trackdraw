import { Vector2, type PerspectiveCamera, type WebGLRenderer } from "three";

export type LapVideo = { width: number; height: number; fps: 30 | 60 };

// Render a deterministic lap from the active Studio scene at the size of the
// video. The drawing buffer changes size for the duration of the export; the
// viewport on the page and the renderer settings are restored afterwards.
export async function exportLap({
  gl,
  camera,
  video: { width, height, fps },
  duration,
  label,
  filename,
  render,
  progress,
  signal,
}: {
  gl: WebGLRenderer;
  camera: PerspectiveCamera;
  video: LapVideo;
  duration: number;
  /** Stays in the picture when the clip leaves Studio. */
  label?: string;
  filename: string;
  render: (time: number) => void;
  progress: (fraction: number) => void;
  signal: AbortSignal;
}) {
  const { Output, Mp4OutputFormat, CanvasSource, BufferTarget } =
    await import("mediabunny");
  signal.throwIfAborted();
  const source = gl.domElement;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Missing video canvas");
  const unit = Math.max(9, Math.round(Math.min(width, height) * 0.023));
  ctx.font = "600 " + unit + "px system-ui";
  const labelWidth = label ? ctx.measureText(label).width + unit * 1.6 : 0;
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const video = new CanvasSource(canvas, {
    codec: "avc",
    // 12 Mbit/s for 1080p at 60 fps, in proportion to the picture.
    bitrate: Math.round(
      fps * 200_000 * Math.max(0.5, (width * height) / (1920 * 1080))
    ),
    keyFrameInterval: 1,
  });
  output.addVideoTrack(video);

  const page = {
    ratio: gl.getPixelRatio(),
    size: gl.getSize(new Vector2()),
    aspect: camera.aspect,
    zoom: camera.zoom,
    fit: source.style.objectFit,
  };
  function resize() {
    if (source.width === width && source.height === height) return;
    // Only the buffer changes. The element keeps its place on the page.
    gl.setPixelRatio(1);
    gl.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  const frames = Math.ceil(duration * fps);
  try {
    source.style.objectFit = "contain";
    await output.start();
    for (let i = 0; i < frames; i++) {
      signal.throwIfAborted();
      const time = i / fps;
      resize();
      render(time);
      ctx.drawImage(source, 0, 0, width, height);
      if (label) {
        ctx.fillStyle = "rgba(10,16,30,.72)";
        ctx.beginPath();
        ctx.roundRect(unit, unit, labelWidth, unit * 2, unit);
        ctx.fill();
        ctx.fillStyle = "white";
        ctx.fillText(label, unit * 1.8, unit * 2.35);
      }
      await video.add(time, Math.min(1 / fps, duration - time));
      if (i % 5 === 0) {
        progress(i / frames);
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    }
    await output.finalize();
  } catch (error) {
    await output.cancel();
    throw error;
  } finally {
    source.style.objectFit = page.fit;
    gl.setPixelRatio(page.ratio);
    gl.setSize(page.size.x, page.size.y, false);
    camera.aspect = page.aspect;
    camera.zoom = page.zoom;
    camera.updateProjectionMatrix();
  }
  signal.throwIfAborted();
  const url = URL.createObjectURL(
    new Blob([target.buffer!], { type: "video/mp4" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
