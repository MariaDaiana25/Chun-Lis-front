import React from "react";

export default function Card({
  label,
  w = 90,
  h = 130,
  cls = "",
  active = false,
  onClick,
  innerRot = 0,
}) {
  return (
    <div
      className={`mesa-card ${cls} ${active ? "active" : ""}`}
      style={{ width: w, height: h, cursor: onClick ? "pointer" : "default" }}
      onClick={onClick}
      role={onClick ? "button" : undefined}
    >
      <div className="card-inner" style={{ transform: `rotate(${innerRot}deg)` }}>
        {label}
      </div>
    </div>
  );
}
