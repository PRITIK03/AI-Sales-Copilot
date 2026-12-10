import { memo, useId } from "react";

// One vector surface instead of many independently masked CSS faces.
export default memo(function ProspectArtwork({ index }: { index: number }) {
  const id = useId();
  const colors =
    index === 0
      ? ["#e7dfff", "#a99bde", "#6c54a8"]
      : index === 1
        ? ["#ffe8d4", "#e8ae87", "#ad7050"]
        : ["#e0fff0", "#9bd6be", "#4e9785"];
  return (
    <svg
      className="prospect-geometry"
      viewBox="0 0 300 220"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`${id}-top`}
          x1="64"
          y1="34"
          x2="228"
          y2="152"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor={colors[0]} />
          <stop offset=".48" stopColor={colors[1]} />
          <stop offset="1" stopColor={colors[2]} />
        </linearGradient>
        <linearGradient
          id={`${id}-edge`}
          x1="70"
          y1="110"
          x2="240"
          y2="155"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor={colors[2]} />
          <stop offset=".6" stopColor={colors[1]} />
          <stop offset="1" stopColor={colors[2]} />
        </linearGradient>
      </defs>
      {index === 1 ? (
            <g transform="translate(0 23) rotate(-18 150 95)">
              <path
                d="M65 80 C65 111 103 133 150 133 C197 133 235 111 235 80 L235 91 C235 122 197 144 150 144 C103 144 65 122 65 91 Z"
                fill={`url(#${id}-edge)`}
              />
              <path
                d="M94 80 C94 61 119 47 150 47 C181 47 206 61 206 80 L206 91 C206 72 181 58 150 58 C119 58 94 72 94 91 Z"
                fill={`url(#${id}-edge)`}
              />
              <path
                d="M65 80 C65 49 103 27 150 27 C197 27 235 49 235 80 C235 111 197 133 150 133 C103 133 65 111 65 80 Z M94 80 C94 99 119 113 150 113 C181 113 206 99 206 80 C206 61 181 47 150 47 C119 47 94 61 94 80 Z"
                fill={`url(#${id}-top)`}
                fillRule="evenodd"
                stroke="#fff0de"
                strokeOpacity=".55"
              />
              <path
                d="M94 80 C94 61 119 47 150 47 C181 47 206 61 206 80"
                stroke="#9b6548"
                strokeWidth="2"
              />
            </g>
        ) : index === 2 ? (
          <>
            <path d="M145 135 C166 131 164 87 180 81" stroke="#5b9e8e" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 6" />
            <circle cx="145" cy="135" r="4" fill="#427d70" />
            <circle cx="180" cy="81" r="4" fill="#427d70" />
            <g transform="translate(4 42) scale(.62)">
              <path
                d="M65 91 Q61 85 70 80 L143 39 Q151 34 160 39 L235 80 Q244 85 237 92 L237 105 Q237 111 229 115 L160 153 Q151 158 142 153 L73 114 Q65 110 65 103 Z"
                fill={`url(#${id}-edge)`}
              />
              <path
                d="M70 80 L143 39 Q151 34 160 39 L235 80 Q244 85 235 91 L160 133 Q151 138 142 133 L70 92 Q60 86 70 80 Z"
                fill={`url(#${id}-top)`}
                stroke={colors[0]}
                strokeOpacity=".7"
              />
            </g>
            <g transform="translate(138 5) scale(.62)">
              <path
                d="M65 91 Q61 85 70 80 L143 39 Q151 34 160 39 L235 80 Q244 85 237 92 L237 105 Q237 111 229 115 L160 153 Q151 158 142 153 L73 114 Q65 110 65 103 Z"
                fill={`url(#${id}-edge)`}
              />
              <path
                d="M70 80 L143 39 Q151 34 160 39 L235 80 Q244 85 235 91 L160 133 Q151 138 142 133 L70 92 Q60 86 70 80 Z"
                fill={`url(#${id}-top)`}
                stroke={colors[0]}
                strokeOpacity=".7"
              />
            </g>
          </>
        ) : (
          <g transform="translate(0 14) rotate(-17 150 100)">
            <path
              d="M65 91 Q61 85 70 80 L143 39 Q151 34 160 39 L235 80 Q244 85 237 92 L237 105 Q237 111 229 115 L160 153 Q151 158 142 153 L73 114 Q65 110 65 103 Z"
              fill={`url(#${id}-edge)`}
            />
            <path
              d="M70 80 L143 39 Q151 34 160 39 L235 80 Q244 85 235 91 L160 133 Q151 138 142 133 L70 92 Q60 86 70 80 Z"
              fill={`url(#${id}-top)`}
              stroke={colors[0]}
              strokeOpacity=".7"
            />
          </g>
        )}
    </svg>
  );
});
