"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GameCanvas, type CameraMoves } from "./GameCanvas";
import { PiecePreview } from "./PiecePreview";
import { createGame, finishClear, hardDrop, moveGame, rotateGame, tickGame, togglePause, type GameState, type Mode, type Vec3 } from "../lib/game";

type ScoreEntry = { initials: string; score: number; cleared: number; at: number };

const defaultCameraMoves: CameraMoves = {
  left: [-1, 0, 0], right: [1, 0, 0], up: [0, 0, -1], down: [0, 0, 1],
};

const storageKey = (mode: Mode) => `volumino.leaderboard.${mode}.v1`;
const formatScore = (score: number) => score.toString().padStart(6, "0");

function TouchButton({ children, onPress, repeat = false, className = "" }: { children: ReactNode; onPress: () => void; repeat?: boolean; className?: string }) {
  const delayRef = useRef<number | null>(null);
  const repeatRef = useRef<number | null>(null);
  const stop = () => {
    if (delayRef.current !== null) window.clearTimeout(delayRef.current);
    if (repeatRef.current !== null) window.clearInterval(repeatRef.current);
    delayRef.current = null;
    repeatRef.current = null;
  };
  const fire = () => {
    navigator.vibrate?.(8);
    onPress();
  };
  return <button
    className={className}
    onPointerDown={(event) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      fire();
      if (repeat) delayRef.current = window.setTimeout(() => { repeatRef.current = window.setInterval(fire, 72); }, 190);
    }}
    onPointerUp={stop}
    onPointerCancel={stop}
    onLostPointerCapture={stop}
  >{children}</button>;
}

function readScores(mode: Mode): ScoreEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey(mode)) ?? "[]") as ScoreEntry[];
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch { return []; }
}

export default function VoluminoGame() {
  const [mode, setMode] = useState<Mode>("2d");
  const [game, setGame] = useState<GameState | null>(null);
  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [initials, setInitials] = useState("YOU");
  const [submitted, setSubmitted] = useState(false);
  const [mobileScoresOpen, setMobileScoresOpen] = useState(false);
  const [cameraMoves, setCameraMoves] = useState<CameraMoves>(defaultCameraMoves);

  useEffect(() => setScores(readScores(mode)), [mode]);

  useEffect(() => {
    if (!game || game.status !== "playing") return;
    const speed = Math.max(120, 820 - (game.level - 1) * 70);
    const timer = window.setInterval(() => setGame((current) => current ? tickGame(current) : current), speed);
    return () => window.clearInterval(timer);
  }, [game?.status, game?.level]);

  useEffect(() => {
    if (game?.status !== "clearing") return;
    navigator.vibrate?.([18, 28, 34]);
    const timer = window.setTimeout(() => setGame((current) => current ? finishClear(current) : current), 520);
    return () => window.clearTimeout(timer);
  }, [game?.status, game?.clearingPlanes]);

  const act = (action: (current: GameState) => GameState) => setGame((current) => current ? action(current) : current);
  const move = (delta: Vec3) => act((current) => moveGame(current, delta));
  const rotate = (axis: "x" | "y" | "z", direction: 1 | -1 = 1) => act((current) => rotateGame(current, axis, direction));

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", " "].includes(event.key)) event.preventDefault();
      if (event.key === "p" || event.key === "P" || event.key === "Escape") return act(togglePause);
      if (event.key === " ") return act(hardDrop);
      if (mode === "2d") {
        if (event.key === "ArrowLeft" || event.key === "a") move([-1, 0, 0]);
        if (event.key === "ArrowRight" || event.key === "d") move([1, 0, 0]);
        if (event.key === "ArrowDown" || event.key === "s") move([0, -1, 0]);
        if (event.key === "z" || event.key === "Z") rotate("z", -1);
        if (event.key === "x" || event.key === "X" || event.key === "ArrowUp") rotate("z", 1);
      } else {
        if (event.key === "ArrowLeft" || event.key === "a") move(cameraMoves.left);
        if (event.key === "ArrowRight" || event.key === "d") move(cameraMoves.right);
        if (event.key === "ArrowUp" || event.key === "w") move(cameraMoves.up);
        if (event.key === "ArrowDown" || event.key === "s") move(cameraMoves.down);
        if (event.key === "q" || event.key === "Q") rotate("y", -1);
        if (event.key === "e" || event.key === "E") rotate("y", 1);
        if (event.key === "z" || event.key === "Z") rotate("x", -1);
        if (event.key === "x" || event.key === "X") rotate("x", 1);
        if (event.key === "c" || event.key === "C") rotate("z", 1);
      }
    };
    window.addEventListener("keydown", handleKey, { passive: false });
    return () => window.removeEventListener("keydown", handleKey);
  }, [mode, cameraMoves]);

  const switchMode = (nextMode: Mode) => {
    setMode(nextMode);
    setGame(null);
    setSubmitted(false);
    setMobileScoresOpen(false);
  };

  const start = () => {
    setGame(createGame(mode));
    setSubmitted(false);
    setInitials("YOU");
    setMobileScoresOpen(false);
  };

  const submitScore = () => {
    if (!game || game.status !== "over" || submitted) return;
    const entry: ScoreEntry = {
      initials: initials.trim().toUpperCase().slice(0, 3) || "YOU",
      score: game.score,
      cleared: game.cleared,
      at: Date.now(),
    };
    const updated = [...scores, entry].sort((a, b) => b.score - a.score || b.cleared - a.cleared).slice(0, 5);
    localStorage.setItem(storageKey(mode), JSON.stringify(updated));
    setScores(updated);
    setSubmitted(true);
  };

  const leaderboard = useMemo(() => Array.from({ length: 5 }, (_, index) => scores[index] ?? null), [scores]);
  const menuNextPiece = useMemo(() => createGame(mode).next, [mode]);
  const nextPiece = game?.next ?? menuNextPiece;
  const status = game?.status ?? "ready";

  return (
    <main className={`game-shell mode-${mode}`}>
      <header className="topbar">
        <button className="brand" onClick={() => setGame(null)} aria-label="Return to game menu"><span>VOLUMINO</span><small>dimensional blockworks</small></button>
        <nav className="mode-switch" aria-label="Game mode">
          <button className={mode === "2d" ? "active" : ""} onClick={() => switchMode("2d")}><i>01</i> 2D CLASSIC</button>
          <button className={mode === "3d" ? "active" : ""} onClick={() => switchMode("3d")}><i>02</i> 3D VOLUME</button>
        </nav>
        <div className="top-actions">
          <button className="scores-button" onClick={() => setMobileScoresOpen(true)} aria-label="Open local leaderboard">SCORES</button>
          <button className="pause-button" data-state={game?.status ?? "ready"} onClick={() => game && act(togglePause)} disabled={!game || game.status === "over"}>{game?.status === "paused" ? "RESUME" : "PAUSE"}</button>
        </div>
      </header>

      <section className="arena">
        <aside className="stats-panel panel">
          <p className="eyebrow">CURRENT RUN</p>
          <div className="stat"><span>SCORE</span><strong>{formatScore(game?.score ?? 0)}</strong></div>
          <div className="split-stats">
            <div className="stat"><span>LEVEL</span><strong>{String(game?.level ?? 1).padStart(2, "0")}</strong></div>
            <div className="stat"><span>{mode === "2d" ? "LINES" : "PLANES"}</span><strong>{String(game?.cleared ?? 0).padStart(2, "0")}</strong></div>
          </div>
          <div className="preview-card"><span>NEXT PIECE</span><strong>{nextPiece.name}</strong><PiecePreview piece={nextPiece} mode={mode} /></div>
          <div className="dimension-readout"><span>WELL</span><b>{mode === "2d" ? "10 × 20" : "4 × 4 × 10"}</b></div>
        </aside>

        <div className="game-stage">
          <GameCanvas mode={mode} game={game} onViewChange={setCameraMoves} />
          <div className="stage-label"><span>{mode === "2d" ? "XY GRID" : "XYZ VOLUMETRIC WELL"}</span><b>{status.toUpperCase()}</b></div>
          <div className="mobile-hud" aria-label="Current game statistics">
            <div><span>SCORE</span><strong>{formatScore(game?.score ?? 0)}</strong></div>
            <div><span>LVL</span><strong>{String(game?.level ?? 1).padStart(2, "0")}</strong></div>
            <div><span>{mode === "2d" ? "LINES" : "PLANES"}</span><strong>{String(game?.cleared ?? 0).padStart(2, "0")}</strong></div>
            <div className="mobile-next-stat"><span>NEXT</span><PiecePreview piece={nextPiece} mode={mode} compact /></div>
          </div>

          {!game && <div className="start-card overlay-card">
            <p>SELECTED // {mode === "2d" ? "2D CLASSIC" : "TRUE 3D VOLUME"}</p>
            <h1>{mode === "2d" ? <>STACK THE<br /><em>IMPOSSIBLE.</em></> : <>OWN EVERY<br /><em>DIMENSION.</em></>}</h1>
            <p className="mode-copy">{mode === "2d" ? "Complete lines in the classic 10 × 20 grid." : "Move and rotate polycubes. Complete 4 × 4 planes."}</p>
            <button className="primary-button" onClick={start}>START RUN <span>↗</span></button>
          </div>}

          {game?.status === "paused" && <div className="pause-overlay overlay-card"><p>RUN SUSPENDED</p><h1>PAUSED</h1><button className="primary-button" onClick={() => act(togglePause)}>RESUME</button></div>}

          {game?.status === "over" && <div className="gameover-overlay overlay-card">
            <p>RUN TERMINATED // {mode.toUpperCase()}</p><h1>GAME <em>OVER.</em></h1>
            {!submitted ? <div className="score-entry"><label htmlFor="initials">LOG SCORE AS</label><input id="initials" value={initials} maxLength={3} onChange={(event) => setInitials(event.target.value.replace(/[^a-z0-9]/gi, ""))} /><button onClick={submitScore}>SAVE</button></div> : <p className="saved-message">SCORE LOGGED LOCALLY ✓</p>}
            <button className="primary-button" onClick={start}>RUN AGAIN</button>
          </div>}

          {game?.status === "playing" && <div className={`touch-controls touch-${mode}`} aria-label={`${mode.toUpperCase()} touch controls`}>
            <section className="touch-section movement-section">
              <span className="control-caption">{mode === "3d" ? "MOVE ON SCREEN" : "MOVE"}</span>
              {mode === "2d" ? <div className="move-pad pad-2d">
                <TouchButton repeat onPress={() => move([-1, 0, 0])} className="direction-button"><span>←</span><small>LEFT</small></TouchButton>
                <TouchButton repeat onPress={() => move([0, -1, 0])} className="direction-button"><span>↓</span><small>SOFT</small></TouchButton>
                <TouchButton repeat onPress={() => move([1, 0, 0])} className="direction-button"><span>→</span><small>RIGHT</small></TouchButton>
              </div> : <div className="move-pad pad-3d">
                <i /><TouchButton repeat onPress={() => move(cameraMoves.up)} className="direction-button"><span>↑</span><small>UP</small></TouchButton><i />
                <TouchButton repeat onPress={() => move(cameraMoves.left)} className="direction-button"><span>←</span><small>LEFT</small></TouchButton>
                <TouchButton repeat onPress={() => move(cameraMoves.down)} className="direction-button"><span>↓</span><small>DOWN</small></TouchButton>
                <TouchButton repeat onPress={() => move(cameraMoves.right)} className="direction-button"><span>→</span><small>RIGHT</small></TouchButton>
              </div>}
            </section>
            <section className="touch-section action-section">
              <span className="control-caption">{mode === "2d" ? "ROTATE / DROP" : "ROTATE XYZ / DROP"}</span>
              {mode === "2d" ? <div className="action-pad action-2d">
                <TouchButton onPress={() => rotate("z", -1)} className="rotate-button"><span>↶</span><small>CCW</small></TouchButton>
                <TouchButton onPress={() => rotate("z", 1)} className="rotate-button primary-action"><span>↷</span><small>ROTATE</small></TouchButton>
                <TouchButton onPress={() => act(hardDrop)} className="drop-button"><span>⇣</span><small>DROP</small></TouchButton>
              </div> : <div className="action-pad action-3d">
                <TouchButton onPress={() => rotate("x", 1)} className="rotate-button"><span>RX</span><small>X AXIS</small></TouchButton>
                <TouchButton onPress={() => rotate("y", 1)} className="rotate-button"><span>RY</span><small>Y AXIS</small></TouchButton>
                <TouchButton onPress={() => rotate("z", 1)} className="rotate-button"><span>RZ</span><small>Z AXIS</small></TouchButton>
                <TouchButton onPress={() => act(hardDrop)} className="drop-button"><span>⇣</span><small>DROP</small></TouchButton>
              </div>}
            </section>
          </div>}
        </div>

        <aside className="leader-panel panel">
          <div><p className="eyebrow">LOCAL LEGENDS // {mode.toUpperCase()}</p><h2>LEADERBOARD</h2></div>
          <ol>{leaderboard.map((entry, index) => <li key={index}><b>{String(index + 1).padStart(2, "0")}</b><span>{entry?.initials ?? "---"}</span><strong>{formatScore(entry?.score ?? 0)}</strong></li>)}</ol>
          <div className="leader-rule" />
          <p className="storage-note">PRIVATE TO THIS DEVICE<br />STORED IN YOUR BROWSER</p>
        </aside>
      </section>

      {mobileScoresOpen && <div className="mobile-scores-backdrop" role="presentation" onPointerDown={() => setMobileScoresOpen(false)}>
        <section className="mobile-scores" role="dialog" aria-modal="true" aria-label={`${mode.toUpperCase()} local leaderboard`} onPointerDown={(event) => event.stopPropagation()}>
          <header><div><p className="eyebrow">LOCAL LEGENDS // {mode.toUpperCase()}</p><h2>LEADERBOARD</h2></div><button onClick={() => setMobileScoresOpen(false)} aria-label="Close leaderboard">×</button></header>
          <ol>{leaderboard.map((entry, index) => <li key={index}><b>{String(index + 1).padStart(2, "0")}</b><span>{entry?.initials ?? "---"}</span><strong>{formatScore(entry?.score ?? 0)}</strong></li>)}</ol>
          <p>SCORES STAY PRIVATE ON THIS DEVICE</p>
        </section>
      </div>}

      <footer className="controls-bar">
        {mode === "2d" ? <><span><b>← → ↓</b> MOVE</span><span><b>Z / X</b> ROTATE</span><span><b>SPACE</b> HARD DROP</span></> : <><span><b>WASD</b> SCREEN-RELATIVE MOVE</span><span><b>Q/E · Z/X · C</b> ROTATE XYZ</span><span><b>DRAG</b> ORBIT VIEW</span><span><b>SPACE</b> HARD DROP</span></>}
        <span><b>P</b> PAUSE</span>
      </footer>
    </main>
  );
}
