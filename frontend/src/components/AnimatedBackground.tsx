export function AnimatedBackground() {
  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
      <div className="absolute inset-0 bg-mesh" />
      <div
        className="absolute top-1/4 left-1/4 h-[500px] w-[500px] rounded-full bg-accent-magenta/20 blur-[128px] mix-blend-screen"
        style={{ animation: "blob 7s infinite ease-in-out" }}
      />
      <div
        className="absolute top-1/2 right-1/4 h-[400px] w-[400px] rounded-full bg-accent-cyan/15 blur-[128px] mix-blend-screen"
        style={{ animation: "blob 7s infinite ease-in-out 2s" }}
      />
      <div
        className="absolute bottom-1/4 left-1/2 h-[450px] w-[450px] rounded-full bg-indigo-600/15 blur-[128px] mix-blend-screen"
        style={{ animation: "blob 7s infinite ease-in-out 4s" }}
      />
    </div>
  );
}
