import type { SVGProps } from "react";

function baseProps(props: SVGProps<SVGSVGElement>) {
  return {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    ...props,
  };
}

export function UsOutlineIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      version="1.0"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 600 600"
      {...props}
    >
      <g
        transform="translate(0,600) scale(0.1,-0.1)"
        fill="currentColor"
        stroke="none"
      >
        <path d="M4716 4048 c-13 -18 -33 -65 -45 -104 -25 -86 -42 -109 -125 -168
-51 -36 -70 -58 -99 -113 -41 -78 -60 -99 -137 -143 -30 -17 -68 -44 -85 -60
-66 -62 -104 -80 -167 -80 -54 0 -64 -3 -101 -35 -46 -40 -75 -50 -112 -41
-44 11 -58 48 -64 170 -4 61 -9 116 -13 122 -4 6 -46 13 -93 16 -97 5 -110 13
-154 95 l-26 48 -100 7 c-70 4 -128 15 -194 37 -132 43 -163 45 -372 26 -197
-18 -238 -17 -464 16 -222 32 -366 66 -491 115 -80 31 -127 44 -152 42 -34 -3
-38 -7 -49 -43 -7 -22 -15 -52 -18 -67 -3 -16 -9 -28 -14 -28 -5 0 -33 20 -62
45 -29 25 -58 45 -65 45 -15 0 -21 -23 -39 -152 -11 -81 -27 -139 -65 -238
-92 -238 -96 -290 -34 -450 23 -61 40 -129 50 -203 22 -157 36 -184 162 -305
59 -56 118 -109 132 -116 14 -7 67 -23 118 -36 73 -18 110 -34 170 -73 144
-94 177 -101 297 -67 138 40 174 23 282 -135 27 -38 63 -78 81 -88 31 -18 39
-19 103 -7 66 13 71 12 97 -7 15 -11 55 -73 89 -138 64 -122 123 -195 156
-195 10 0 31 7 47 15 28 14 37 34 69 150 17 64 66 130 108 148 23 9 79 17 143
20 141 6 182 23 220 91 58 103 87 117 183 93 34 -9 108 -18 165 -20 139 -7
158 -18 255 -148 131 -175 155 -201 185 -197 16 2 32 13 41 29 24 44 0 121
-77 246 -180 294 -178 314 52 517 84 75 123 137 112 182 -4 13 -22 57 -41 97
-50 106 -47 137 25 228 38 48 67 120 55 138 -14 23 12 77 66 136 66 74 73 91
61 156 -12 62 3 97 73 170 73 77 75 90 24 175 -55 92 -77 114 -110 114 -20 0
-35 -10 -53 -32z" />
      </g>
    </svg>
  );
}

export function EuropeOutlineIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      version="1.0"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 600 600"
      {...props}
    >
      <g
        transform="translate(0,600) scale(0.1,-0.1)"
        fill="currentColor"
        stroke="none"
      >
        <path d="M3720 4225 l0 -265 -92 -185 c-126 -252 -127 -251 -130 38 l-3 222
-195 3 -194 2 -111 -110 -110 -110 -189 -2 -190 -3 -74 -298 -75 -299 174
-174 174 -174 125 124 125 125 55 -29 c55 -28 56 -29 78 -103 l22 -76 -20 -97
c-11 -54 -22 -99 -24 -102 -3 -2 -84 8 -181 23 l-176 26 -252 -37 -252 -37
-142 -141 -143 -141 0 -115 0 -116 -55 -54 -55 -54 -108 107 c-59 59 -111 107
-116 107 -4 0 -84 -73 -177 -162 l-169 -161 0 -277 0 -278 149 -141 149 -141
191 0 191 0 0 133 0 132 193 95 c171 85 200 103 264 164 40 38 75 67 77 65 2
-2 45 -86 95 -187 l91 -182 203 2 202 3 3 223 c2 214 3 222 22 222 16 0 39
-38 110 -180 l90 -180 0 -155 0 -155 192 0 193 0 157 157 156 156 -111 223
-112 224 70 70 69 70 111 0 110 0 87 87 88 88 88 -88 87 -87 313 0 312 0 0
188 0 189 -115 114 -114 114 -2 110 -1 110 -76 77 -75 77 191 92 192 92 0 204
0 203 -250 0 -250 0 -91 182 -91 181 1 121 2 120 -148 148 -148 148 -192 0
-193 0 0 -265z" />
        <path d="M1692 3637 l-222 -222 0 -160 0 -160 145 -145 145 -145 193 0 192 0
0 417 0 418 -110 110 c-60 60 -112 110 -115 110 -3 0 -105 -100 -228 -223z" />
      </g>
    </svg>
  );
}

export function AsiaOutlineIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      version="1.0"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 600 600"
      {...props}
    >
      <g
        transform="translate(0,600) scale(0.1,-0.1)"
        fill="currentColor"
        stroke="none"
      >
        <path d="M2597 4483 c-4 -3 -7 -89 -7 -191 l0 -184 75 -77 74 -77 -144 -72
-145 -72 -88 0 c-73 0 -126 10 -319 59 l-233 59 -285 -70 -285 -70 0 -182 0
-183 115 -112 115 -111 0 -179 0 -178 -115 -107 -115 -108 0 -164 0 -164 148
-145 147 -144 160 -1 161 0 148 149 147 149 -1 59 c-2 90 -2 93 20 93 16 0 38
-37 110 -180 l90 -180 0 -155 0 -155 193 0 192 0 110 110 110 110 147 0 148 0
0 115 0 115 83 0 82 0 143 143 142 142 0 83 0 82 83 0 82 0 163 163 c89 89
162 167 162 172 0 5 -58 68 -129 140 -71 71 -130 137 -131 145 -7 50 -7 50
110 50 l110 0 0 -110 0 -110 193 0 192 0 110 110 110 110 153 0 152 0 -2 210
-3 211 -390 129 -390 130 -172 0 -173 0 0 110 0 110 -257 0 -257 0 -116 115
-117 115 -300 0 c-165 0 -303 -3 -306 -7z" />
        <path d="M1810 4150 l0 -110 225 0 225 0 0 110 0 110 -225 0 -225 0 0 -110z" />
        <path d="M4100 2555 l-95 -95 -87 0 -88 0 0 -110 0 -110 138 0 137 0 128 128
127 127 -78 78 c-42 42 -80 77 -82 77 -3 0 -48 -43 -100 -95z" />
        <path d="M3720 2010 l0 -111 113 3 112 3 3 108 3 107 -116 0 -115 0 0 -110z" />
        <path d="M3270 1730 l0 -170 215 0 c125 0 215 4 215 9 0 5 -29 81 -64 168
l-64 158 -151 3 -151 3 0 -171z" />
        <path d="M3837 1783 c-4 -3 -7 -55 -7 -115 l0 -108 92 0 93 0 95 -95 95 -95
80 80 80 80 -130 130 -130 130 -131 0 c-72 0 -134 -3 -137 -7z" />
        <path d="M2820 1525 l0 -145 250 -125 c137 -69 253 -125 258 -125 6 0 102 181
102 193 0 1 -85 45 -190 97 l-189 94 -3 76 -3 75 -112 3 -113 3 0 -146z" />
        <path d="M3494 1437 c-2 -7 -3 -58 -2 -113 l3 -99 113 -3 112 -3 0 116 0 115
-110 0 c-83 0 -112 -3 -116 -13z" />
      </g>
    </svg>
  );
}

export function WorldOutlineIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...baseProps(props)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3" />
    </svg>
  );
}

export function FinancialsIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...baseProps(props)}>
      <path d="M4 19.5h16" />
      <path d="M6.5 15.5v-4" />
      <path d="M11 15.5v-7" />
      <path d="M15.5 15.5v-5.5" />
      <path d="M6 10.5 11 8l4 1.5 3-3" />
    </svg>
  );
}

export function PersonalIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...baseProps(props)}>
      <path d="M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
      <path d="M6 19c0-3.3 2.7-5 6-5s6 1.7 6 5" />
    </svg>
  );
}

export function MacroIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...baseProps(props)}>
      <path d="M4 17.5h16" />
      <path d="M6 14.5V9" />
      <path d="M10 14.5V6.5" />
      <path d="M14 14.5V11" />
      <path d="M18 14.5V8" />
    </svg>
  );
}

export function GymIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...baseProps(props)}>
      <path d="M6.5 9.5v5" />
      <path d="M17.5 9.5v5" />
      <path d="M4.5 12h15" />
      <path d="M8 8.5v7" />
      <path d="M16 8.5v7" />
    </svg>
  );
}

export function PoolIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...baseProps(props)}>
      <path d="M2 18c1.4 0 2.1-.7 3.5-.7s2.1.7 3.5.7 2.1-.7 3.5-.7 2.1.7 3.5.7 2.1-.7 3.5-.7 2.1.7 3.5.7" />
      <path d="M2 14c1.4 0 2.1-.7 3.5-.7s2.1.7 3.5.7 2.1-.7 3.5-.7 2.1.7 3.5.7 2.1-.7 3.5-.7 2.1.7 3.5.7" />
      <path d="M9 6l2-2 2 2 2-2 2 2" />
      <path d="M9 10V6" />
      <path d="M15 10V6" />
    </svg>
  );
}

export function TravelIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...baseProps(props)}>
      <path d="M19.5 12.4A8.5 8.5 0 1 1 11.6 4.5" />
      <path d="M2.6 13h17" />
      <path d="M11 4.6c-2.3 2.4-3.4 5.2-3.4 8.4s1.1 6 3.4 8.4c2.3-2.4 3.4-5.2 3.4-8.4" />
      {/* Plane silhouette from Material Icons "flight" (Apache 2.0) */}
      <g
        transform="translate(18.2 5.8) rotate(45) scale(0.46) translate(-11.5 -12)"
        fill="currentColor"
        stroke="none"
      >
        <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
      </g>
    </svg>
  );
}

export function PlaneIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...baseProps(props)}>
      <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
    </svg>
  );
}

export function GamesIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...baseProps(props)}>
      <path d="M7.5 7h9a5 5 0 0 1 4.9 4.2l.6 3.7a2.6 2.6 0 0 1-4.6 2L15.5 15h-7l-1.9 1.9a2.6 2.6 0 0 1-4.6-2l.6-3.7A5 5 0 0 1 7.5 7Z" />
      <path d="M8 9.5v3" />
      <path d="M6.5 11h3" />
      <path d="M15 11h.01" />
      <path d="M17.5 11h.01" />
    </svg>
  );
}

export function TetrisIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...baseProps(props)}>
      <path d="M9 6h6v6h6v6H3v-6h6Z" />
      <path d="M9 12v6" />
      <path d="M15 12v6" />
      <path d="M9 12h6" />
    </svg>
  );
}

export function SnakeIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...baseProps(props)}>
      <path d="M4 19h11a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7" />
      <path d="M16 3.2c2.2 0 3.6.7 3.6 1.8S18.2 6.8 16 6.8" />
      <path d="M19.6 5H22" />
    </svg>
  );
}

export function MergeIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...baseProps(props)}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
      <path d="M14 7h2.5a1 1 0 0 1 1 1v2.5" />
      <path d="M10 17H7.5a1 1 0 0 1-1-1v-2.5" />
    </svg>
  );
}

export function BreakoutIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...baseProps(props)}>
      <path d="M4 4.5h6v4H4z" />
      <path d="M14 4.5h6v4h-6z" />
      <circle cx="13.5" cy="13.5" r="1.5" />
      <path d="M7 19.5h8" />
    </svg>
  );
}
