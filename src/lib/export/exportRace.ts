// Render a deterministic lap from the active Studio scene. Copy to an even-sized
// target for AVC and keep the original viewport and renderer settings intact.
export async function exportRace(
  source: HTMLCanvasElement,
  duration: number,
  label: string,
  render: (time: number) => void,
  progress: (fraction: number) => void,
  signal: AbortSignal,
  fps: 30 | 60 = 60
) {
  const { Output, Mp4OutputFormat, CanvasSource, BufferTarget } =
    await import("mediabunny");
  signal.throwIfAborted();
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1920 / Math.max(source.width, source.height));
  canvas.width = Math.max(2, 2 * Math.floor((source.width * scale) / 2));
  canvas.height = Math.max(2, 2 * Math.floor((source.height * scale) / 2));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Missing video canvas");
  // Retain the simulation label when the clip leaves Studio.
  const unit = Math.max(
    9,
    Math.round(Math.min(canvas.width, canvas.height) * 0.023)
  );
  ctx.font = "600 " + unit + "px system-ui";
  const labelWidth = ctx.measureText(label).width + unit * 1.6;
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const video = new CanvasSource(canvas, {
    codec: "avc",
    bitrate: fps * 200_000,
    keyFrameInterval: 1,
  });
  output.addVideoTrack(video);

  const frames = Math.ceil(duration * fps);
  try {
    await output.start();
    for (let i = 0; i < frames; i++) {
      signal.throwIfAborted();
      const time = i / fps;
      render(time);
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "rgba(10,16,30,.72)";
      ctx.beginPath();
      ctx.roundRect(unit, unit, labelWidth, unit * 2, unit);
      ctx.fill();
      ctx.fillStyle = "white";
      ctx.fillText(label, unit * 1.8, unit * 2.35);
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
  }
  signal.throwIfAborted();
  const url = URL.createObjectURL(
    new Blob([target.buffer!], { type: "video/mp4" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "trackdraw-race-simulation.mp4";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
