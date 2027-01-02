return (
  <section className="relative flex-1 min-h-0 bg-black overflow-hidden">

    {/* Live webcam feed */}
    <div
      className="absolute inset-0"
      style={{ transform: front ? 'scaleX(-1)' : undefined }}
    >
      <video
        ref={video}
        autoPlay
        playsInline
        muted
        className="absolute inset-0 z-0 w-full h-full object-contain"
        style={{ background: 'transparent' }}
      />

      {/* Hand and face tracking overlay */}
      <canvas
        ref={canvas}
        className="absolute inset-0 z-10 w-full h-full object-contain pointer-events-none"
        style={{ background: 'transparent' }}
      />

      {/* X-ray anatomy overlay */}
      <canvas
        key={String(on) + front}
        ref={bone}
        className="absolute inset-0 z-20 w-full h-full object-contain pointer-events-none"
        style={{ background: 'transparent' }}
      />
    </div>

    {/* Camera controls */}
    <div className="absolute bottom-3 left-3 right-3 sm:right-auto z-30 flex flex-wrap gap-2 items-center bg-[#08141f]/90 border border-[#294354] rounded-xl p-3 shadow-2xl backdrop-blur-xl">

      <button onClick={() => {
        if (on) setStatus('Camera stopped.');
        setOn(!on);
      }}>
        {on ? 'Stop camera' : 'Start camera'}
      </button>

      <button onClick={() => setFront(!front)}>
        Switch camera
      </button>

      <button onClick={() => lines.current.pop()}>
        Undo square
      </button>

      <button onClick={() => (lines.current = [])}>
        Clear squares
      </button>

      <span role="status" className="text-sm w-full">
        {status}
      </span>

    </div>
  </section>
);
