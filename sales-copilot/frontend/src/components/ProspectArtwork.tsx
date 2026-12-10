import { memo } from "react";

// Small product diagrams give each sample company a distinct visual language.
// All detail stays inside a single SVG so the card needs no extra render loop.
export default memo(function ProspectArtwork({ index }: { index: number }) {
  return (
    <svg className="prospect-geometry" viewBox="0 0 360 200" fill="none" aria-hidden="true">
      {index === 0 ? (
        <>
          <g stroke="#85aac1" strokeOpacity=".38" strokeWidth="1">
            <path d="M14 64H46M14 99H46M14 134H46M305 60H348M305 95H348M305 130H348" />
            <path d="M28 50V148M331 44V153" strokeDasharray="3 6" />
          </g>
          <g className="art-primary">
            <rect x="62" y="45" width="233" height="120" rx="13" fill="#4e7692" opacity=".18" transform="translate(5 8)" />
            <rect x="62" y="45" width="233" height="120" rx="13" fill="#f8fcfd" stroke="#89a9be" />
            <path d="M62 74H295" stroke="#d5e5ed" />
            <circle cx="78" cy="59" r="3" fill="#68a9bb" />
            <circle cx="89" cy="59" r="3" fill="#bed2de" />
            <circle cx="100" cy="59" r="3" fill="#bed2de" />
            <text x="113" y="62" fill="#476984" fontFamily="DM Sans, sans-serif" fontSize="8" fontWeight="700" letterSpacing="1">SIGNAL DESK</text>
            <path d="M83 131H273" stroke="#dce9ef" />
            <path d="M83 108H273" stroke="#e5eef2" />
            <path d="M84 135C105 132 113 111 130 116S155 133 173 104 200 112 218 95 244 104 271 85" stroke="#4d8baa" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="218" cy="95" r="5" fill="#fff" stroke="#4d8baa" strokeWidth="2" />
            <rect x="83" y="86" width="67" height="5" rx="2.5" fill="#dae7ed" />
            <rect x="83" y="97" width="44" height="4" rx="2" fill="#e8f0f3" />
            <rect x="84" y="146" width="43" height="7" rx="3.5" fill="#d9e9e7" />
            <rect x="134" y="146" width="35" height="7" rx="3.5" fill="#e5edf1" />
          </g>
          <g className="art-secondary">
            <rect x="299" y="83" width="47" height="66" rx="9" fill="#527d96" opacity=".19" transform="translate(3 5)" />
            <rect x="299" y="83" width="47" height="66" rx="9" fill="#d7eaf0" stroke="#8bafc1" />
            <circle cx="322.5" cy="104" r="10" fill="#f7fcfd" />
            <path d="M316 104L321 109 329 99" stroke="#4f8ca4" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="310" y="124" width="25" height="4" rx="2" fill="#8db5c5" />
            <rect x="314" y="133" width="17" height="3" rx="1.5" fill="#b2ced7" />
          </g>
        </>
      ) : index === 1 ? (
        <>
          <g className="art-route" stroke="#b78978" strokeWidth="1.5" strokeLinecap="round">
            <path d="M18 132C61 132 69 100 111 100" strokeDasharray="5 6" />
            <path d="M249 101C293 101 296 61 344 61" strokeDasharray="5 6" />
          </g>
          <g className="art-primary">
            <path d="M107 35H241L254 48V165H107Z" fill="#a56e5e" opacity=".16" transform="translate(5 7)" />
            <path d="M107 35H241L254 48V165H107Z" fill="#fffaf5" stroke="#bd9787" />
            <path d="M241 35V48H254" stroke="#bd9787" />
            <text x="125" y="59" fill="#815c51" fontFamily="DM Sans, sans-serif" fontSize="8" fontWeight="700" letterSpacing="1">PAYMENT FLOW</text>
            <path d="M125 69H235" stroke="#ead9ce" />
            <rect x="125" y="81" width="18" height="18" rx="5" fill="#e7c4ae" />
            <path d="M131 90H137M134 87V93" stroke="#9b6b5a" strokeWidth="1.4" strokeLinecap="round" />
            <rect x="151" y="84" width="50" height="5" rx="2.5" fill="#b99382" />
            <rect x="151" y="93" width="31" height="4" rx="2" fill="#dfc8bb" />
            <rect x="212" y="86" width="24" height="6" rx="3" fill="#d9b5a3" />
            <path d="M125 108H236" stroke="#eadbd2" />
            <rect x="125" y="119" width="18" height="18" rx="5" fill="#d8e8dd" />
            <path d="M130 128L133 131 138 125" stroke="#548c78" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="151" y="122" width="57" height="5" rx="2.5" fill="#b99382" />
            <rect x="151" y="131" width="38" height="4" rx="2" fill="#dfc8bb" />
            <rect x="212" y="124" width="24" height="6" rx="3" fill="#d9b5a3" />
            <path d="M125 149H236" stroke="#eadbd2" />
            <circle cx="130" cy="157" r="3" fill="#6fa890" />
            <rect x="140" y="155" width="58" height="4" rx="2" fill="#d8c2b4" />
          </g>
          <g className="art-secondary">
            <rect x="27" y="105" width="62" height="52" rx="9" fill="#ead1c2" stroke="#bf9887" />
            <rect x="38" y="118" width="39" height="5" rx="2.5" fill="#aa7d6a" />
            <rect x="38" y="130" width="27" height="4" rx="2" fill="#c59f8f" />
            <circle cx="69" cy="143" r="4" fill="#7fae93" />
            <rect x="274" y="45" width="64" height="50" rx="9" fill="#815b53" />
            <path d="M287 68L296 77 324 56" stroke="#f4e8d9" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="287" y="83" width="26" height="3" rx="1.5" fill="#c7a998" />
          </g>
          <path d="M91 100L97 96 101 101 96 105Z M260 99L265 95 270 100 265 104Z" fill="#b37d6b" />
        </>
      ) : (
        <>
          <g stroke="#7cbaa7" strokeOpacity=".4" strokeWidth="1">
            <path d="M15 60C71 46 83 77 140 67S219 33 344 54" />
            <path d="M13 145C73 133 88 166 151 145S258 113 347 131" />
            <path d="M27 38V165M334 35V165" strokeDasharray="3 7" />
          </g>
          <path d="M53 142C92 144 91 76 158 82S238 141 300 60" stroke="#9ecdbc" strokeWidth="9" strokeLinecap="round" />
          <path className="art-route" d="M53 142C92 144 91 76 158 82S238 141 300 60" stroke="#428e78" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 7" />
          <g className="art-primary">
            <rect x="96" y="102" width="109" height="48" rx="9" fill="#5f9c8b" opacity=".17" transform="translate(4 6)" />
            <rect x="96" y="102" width="109" height="48" rx="9" fill="#f6fcf8" stroke="#8dbdaa" />
            <text x="109" y="118" fill="#4c806e" fontFamily="DM Sans, sans-serif" fontSize="7.5" fontWeight="700" letterSpacing=".7">NORTH / 01</text>
            <rect x="109" y="126" width="59" height="5" rx="2.5" fill="#9fcbbb" />
            <rect x="109" y="136" width="38" height="4" rx="2" fill="#d0e6db" />
            <circle cx="185" cy="129" r="8" fill="#d9eee3" />
            <path d="M181 129L184 132 189 126" stroke="#4c967d" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <g className="art-secondary">
            <rect x="226" y="36" width="98" height="48" rx="9" fill="#5f9c8b" opacity=".17" transform="translate(4 6)" />
            <rect x="226" y="36" width="98" height="48" rx="9" fill="#f6fcf8" stroke="#8dbdaa" />
            <text x="238" y="52" fill="#4c806e" fontFamily="DM Sans, sans-serif" fontSize="7.5" fontWeight="700" letterSpacing=".7">EAST / 02</text>
            <rect x="238" y="61" width="53" height="5" rx="2.5" fill="#9fcbbb" />
            <rect x="238" y="71" width="70" height="4" rx="2" fill="#d0e6db" />
          </g>
          <g className="art-beacons">
            <circle cx="53" cy="142" r="8" fill="#f6fcf8" stroke="#4a927c" strokeWidth="2" />
            <circle cx="53" cy="142" r="2.5" fill="#4a927c" />
            <circle cx="158" cy="82" r="8" fill="#f6fcf8" stroke="#4a927c" strokeWidth="2" />
            <circle cx="158" cy="82" r="2.5" fill="#4a927c" />
            <circle cx="300" cy="60" r="8" fill="#f6fcf8" stroke="#4a927c" strokeWidth="2" />
            <circle cx="300" cy="60" r="2.5" fill="#4a927c" />
          </g>
        </>
      )}
    </svg>
  );
});
