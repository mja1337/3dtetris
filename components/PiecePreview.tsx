import type { CSSProperties } from "react";
import type { Mode, Piece } from "../lib/game";

type PreviewPiece = Omit<Piece, "position">;

export function PiecePreview({ piece, mode, compact = false }: { piece: PreviewPiece; mode: Mode; compact?: boolean }) {
  const xs = piece.cells.map(([x]) => x);
  const ys = piece.cells.map(([, y]) => y);
  const zs = piece.cells.map(([, , z]) => z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const minZ = Math.min(...zs);

  if (mode === "2d") {
    const width = maxX - minX + 1;
    const height = maxY - minY + 1;
    return <div className={`piece-preview preview-2d${compact ? " compact" : ""}`} aria-label={`${piece.name} next piece`}>
      <div className="preview-grid" style={{ gridTemplateColumns: `repeat(${width}, 1fr)`, gridTemplateRows: `repeat(${height}, 1fr)` }}>
        {piece.cells.map(([x, y], index) => <i key={index} style={{ gridColumn: x - minX + 1, gridRow: maxY - y + 1, backgroundColor: `#${piece.color.toString(16).padStart(6, "0")}` }} />)}
      </div>
    </div>;
  }

  const projected = piece.cells.map(([x, y, z], index) => ({
    index,
    x: x - minX,
    y: y - minY,
    z: z - minZ,
  })).sort((a, b) => (a.x + a.z + a.y) - (b.x + b.z + b.y));
  const centerOffset = (maxX - minX) * 10;

  return <div className={`piece-preview preview-3d${compact ? " compact" : ""}`} aria-label={`${piece.name} volumetric next piece`}>
    <div className="voxel-stage">
      {projected.map((cell) => <i key={cell.index} className="preview-voxel" style={{
        "--voxel-color": `#${piece.color.toString(16).padStart(6, "0")}`,
        left: `calc(50% + ${(cell.x - cell.z) * 18 - centerOffset}px)`,
        top: `${34 + (cell.x + cell.z) * 8 - cell.y * 19}px`,
        zIndex: cell.x + cell.z + cell.y + 1,
      } as CSSProperties} />)}
    </div>
  </div>;
}
