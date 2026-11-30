import type { ReactNode } from "react";
import type { GuideFigureData } from "../exerciseContent";

interface GuideFigureProps {
  figure: GuideFigureData;
  className?: string;
  caption?: ReactNode;
}

export function GuideFigure({ figure, className, caption }: GuideFigureProps) {
  return (
    <figure className={className}>
      <img src={figure.src} alt={figure.alt} width={figure.width} height={figure.height} loading="lazy" />
      {caption}
    </figure>
  );
}
