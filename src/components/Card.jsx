import React from "react";
import { cardImages } from "../assets/cards/cardImages";

export default function Card({
  label,
  w = 90,
  h = 130,
  cls = "",
  active = false,
  onClick,
  innerRot = 0,
}) {
  const imgSrc = cardImages[label];
  return (
    <div
      className={`mesa-card ${cls} ${active ? "active" : ""}`}
      style={{ width: w, height: h, cursor: onClick ? "pointer" : "default" }}
      onClick={onClick}
      role={onClick ? "button" : undefined}
    >
      <div
        className="card-inner"
        style={{ transform: `rotate(${innerRot}deg)` }}
      >
        {imgSrc ? <img src={imgSrc} alt={label} width={w} height={h} /> : label}
      </div>
    </div>
  );
}
