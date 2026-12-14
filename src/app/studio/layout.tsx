export default function StudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div style={{ "--radius": "0.375rem" } as React.CSSProperties}>
      {children}
    </div>
  );
}
