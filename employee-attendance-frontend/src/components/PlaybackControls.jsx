import { useEffect } from "react";

const PlaybackControls = ({
  playing,
  setPlaying,
  playIndex,
  setPlayIndex,
  max,
}) => {
  useEffect(() => {
    if (!playing) return;

    const timer = setInterval(() => {
      setPlayIndex(i => (i < max ? i + 1 : i));
    }, 700);

    return () => clearInterval(timer);
  }, [playing, max, setPlayIndex]);

  return (
    <div className="playback">
      <button onClick={() => setPlaying(true)}>▶ Play</button>
      <button onClick={() => setPlaying(false)}>⏸ Pause</button>

      <input
        type="range"
        min="0"
        max={max}
        value={playIndex}
        onChange={e => setPlayIndex(+e.target.value)}
      />
    </div>
  );
};

export default PlaybackControls;
