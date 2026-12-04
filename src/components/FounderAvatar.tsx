import React from "react";
import daraAvatarImg from "../assets/images/dara_avatar_3d_1796379247780.jpg";

interface FounderAvatarProps {
  size?: number;
  waving?: boolean;
  idle?: boolean;
  className?: string;
}

/**
 * Portrait-derived semi-realistic 3D illustrated avatar generated from src/assets/founder.webp,
 * gently animated with CSS transform/opacity and used across launcher, header, and replies.
 */
export function FounderAvatar({
  size = 44,
  waving = false,
  idle = false,
  className = "",
}: FounderAvatarProps) {
  return (
    <span
      className={[
        "dara-avatar",
        idle ? "is-idle" : "",
        waving ? "is-waving" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span className="dara-avatar-ring" />
      <span className="dara-avatar-frame">
        <img
          src={daraAvatarImg}
          alt=""
          referrerPolicy="no-referrer"
          draggable={false}
        />
      </span>
    </span>
  );
}
