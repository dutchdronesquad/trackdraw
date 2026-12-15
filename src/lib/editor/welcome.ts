export function shouldShowStarterForDesign(params: {
  title: string;
  shapeCount: number;
}) {
  const title = params.title.trim();
  return params.shapeCount === 0 && (!title || title === "New Track");
}
