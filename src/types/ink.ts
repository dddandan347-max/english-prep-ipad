export type InkToolType = 'pen' | 'highlighter' | 'eraser' | 'lasso';

export type InkLayerRole = 'exam' | 'review'; // 做题黑蓝荧光图层 vs 批改红笔复盘图层

export interface InkPoint {
  x: number;        // Normalized 0..1 relative to anchor container width
  y: number;        // Normalized 0..1 relative to anchor container height
  pressure: number; // 0..1 Apple Pencil pressure
}

export interface InkStroke {
  id: string;
  paperId: string;
  sectionId: string;
  anchorId: string; // e.g. `para-0`, `margin-0`, `question-21`
  round: number;    // Bound to attempt round (1 = 一刷, 2 = 二刷) so 无痕二刷 hides round 1 strokes
  layer: InkLayerRole;
  tool: InkToolType;
  color: string;
  size: number;
  isStraightLine?: boolean;
  points: InkPoint[];
  createdAt: number;
}
