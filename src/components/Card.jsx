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
      style={{
        width: w,
        height: h,
        cursor: onClick ? "pointer" : "default",
        border: active ? "3px solid gold" : "2px solid #1976d2",
        boxShadow: active ? "0 0 16px 4px gold" : undefined,
        transform: active ? "translateY(-10px) scale(1.07)" : "none",
        zIndex: active ? 2 : 1,
        transition: "border 0.2s, box-shadow 0.2s, transform 0.2s",
      }}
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
