/* ==========================================================================
   Animated Cartoon Mascots: 浪浪 (英短·蓝白毛衣) & 波波 (美短·鹅黄小熊背心)
   Hand-crafted multi-part layered SVG with state-driven CSS animations
   ========================================================================== */

const CAT_PET_QUOTES = {
  langlang: [
    '呼噜呼噜～再摸两下我就原谅你刚才驼背啦！',
    '浪浪眯起冰蓝大眼：脊柱往上拔高 1 厘米，好看多了！',
    '本监工宣布：肩膀立刻沉下去，远离耳朵！',
    '浪浪蹭了蹭你的手：今天练完普拉提/体态，奖励双倍呼噜～',
    '12° 小侧弯不怕，慢慢练核心，浪浪天天陪着你！'
  ],
  bobo: [
    '波波疯狂摇绿逗猫棒：起来走两步！动起来超快乐的！',
    '波波歪头杀：收下巴！别让脖子偷偷往前伸啦～',
    '喵呜～摸完波波就去做一组靠墙天使好不好？',
    '波波打气中：运动小白也是最棒的，今天比昨天多坚持 1 分钟就赢啦！',
    '足弓抓地、核心收紧，波波给你比大大的猫爪赞 🐾'
  ]
};

let catSvgUid = 0;

/**
 * 浪浪 (Langlang) - Fluffy white British Shorthair with ice-blue eyes & sky-blue fuzzy trim vest
 * Actions: 'supervise' | 'happy' | 'celebrate' | 'wall_angel' | 'breathe' | 'sleepy' | 'camera' | 'peek'
 */
function renderLanglangSVG(action = 'supervise', size = 128) {
  const uid = `l${++catSvgUid}`;
  const isSleepy = action === 'sleepy' || action === 'breathe';
  const isSupervise = action === 'supervise';
  const isCelebrate = action === 'celebrate';
  const isWallAngel = action === 'wall_angel';
  const isHappy = action === 'happy';
  const isCamera = action === 'camera';
  const showCapsule = isSupervise;

  const eyesHtml = isSleepy
    ? `
      <path d="M46 66 Q53 71 60 66" fill="none" stroke="#433832" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M80 66 Q87 71 94 66" fill="none" stroke="#433832" stroke-width="2.8" stroke-linecap="round"/>
    `
    : isHappy
    ? `
      <path d="M46 66 Q53 59 60 66" fill="none" stroke="#433832" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M80 66 Q87 59 94 66" fill="none" stroke="#433832" stroke-width="2.8" stroke-linecap="round"/>
    `
    : `
      <g class="cat-eyes-blink">
        <!-- Left Ice Blue Eye -->
        <circle cx="53" cy="65" r="8.2" fill="#3B6FA6"/>
        <circle cx="53" cy="65.8" r="6.4" fill="url(#${uid}Eye)"/>
        <circle cx="53" cy="65" r="3.4" fill="#1F2B38"/>
        <circle cx="50.5" cy="62.2" r="2.2" fill="#FFFFFF"/>
        <circle cx="55.6" cy="67.8" r="1.1" fill="#FFFFFF"/>
        <!-- Right Ice Blue Eye -->
        <circle cx="87" cy="65" r="8.2" fill="#3B6FA6"/>
        <circle cx="87" cy="65.8" r="6.4" fill="url(#${uid}Eye)"/>
        <circle cx="87" cy="65" r="3.4" fill="#1F2B38"/>
        <circle cx="84.5" cy="62.2" r="2.2" fill="#FFFFFF"/>
        <circle cx="89.6" cy="67.8" r="1.1" fill="#FFFFFF"/>
        ${isSupervise ? `
          <!-- Judgy half-lidded supervisor eyelids -->
          <path d="M43 60 Q53 63.5 63 60 L63 55 L43 55 Z" fill="#FCF9F4"/>
          <path d="M44 60.5 Q53 63.5 62 60.5" fill="none" stroke="#4A3F38" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M77 60 Q87 63.5 97 60 L97 55 L77 55 Z" fill="#FCF9F4"/>
          <path d="M78 60.5 Q87 63.5 96 60.5" fill="none" stroke="#4A3F38" stroke-width="2.2" stroke-linecap="round"/>
        ` : ''}
        ${isCelebrate ? `
          <text x="48" y="61" font-size="8" fill="#FFF7C2">✦</text>
          <text x="82" y="61" font-size="8" fill="#FFF7C2">✦</text>
        ` : ''}
      </g>
    `;

  const mouthHtml = isSupervise
    ? `<path d="M66 76 Q70 74.5 74 76" fill="none" stroke="#4A3F38" stroke-width="2" stroke-linecap="round"/>`
    : `<path d="M63 75 Q66.5 79 70 75 Q73.5 79 77 75" fill="none" stroke="#4A3F38" stroke-width="2.2" stroke-linecap="round"/>`;

  const pawsHtml = isWallAngel
    ? `
      <!-- Animated Wall-Angel raised paws -->
      <g class="cat-paw-angel-l">
        <path d="M44 96 Q24 84 26 60" fill="none" stroke="#FCF9F4" stroke-width="12" stroke-linecap="round"/>
        <path d="M44 96 Q24 84 26 60" fill="none" stroke="#4A3F38" stroke-width="2.2" stroke-linecap="round"/>
        <ellipse cx="26" cy="58" rx="7.5" ry="6.5" fill="#FCF9F4" stroke="#4A3F38" stroke-width="2"/>
        <circle cx="26" cy="58" r="2.3" fill="#F2AEBA"/>
      </g>
      <g class="cat-paw-angel-r">
        <path d="M96 96 Q116 84 114 60" fill="none" stroke="#FCF9F4" stroke-width="12" stroke-linecap="round"/>
        <path d="M96 96 Q116 84 114 60" fill="none" stroke="#4A3F38" stroke-width="2.2" stroke-linecap="round"/>
        <ellipse cx="114" cy="58" rx="7.5" ry="6.5" fill="#FCF9F4" stroke="#4A3F38" stroke-width="2"/>
        <circle cx="114" cy="58" r="2.3" fill="#F2AEBA"/>
      </g>
    `
    : isCelebrate
    ? `
      <g class="cat-paw-cheer-l">
        <ellipse cx="34" cy="84" rx="8.5" ry="11" transform="rotate(-35 34 84)" fill="#FCF9F4" stroke="#4A3F38" stroke-width="2.2"/>
        <circle cx="32" cy="80" r="2.5" fill="#F2AEBA"/>
      </g>
      <g class="cat-paw-cheer-r">
        <ellipse cx="106" cy="84" rx="8.5" ry="11" transform="rotate(35 106 84)" fill="#FCF9F4" stroke="#4A3F38" stroke-width="2.2"/>
        <circle cx="108" cy="80" r="2.5" fill="#F2AEBA"/>
      </g>
    `
    : isCamera
    ? `
      <ellipse cx="47" cy="108" rx="9" ry="7" fill="#FCF9F4" stroke="#4A3F38" stroke-width="2.2"/>
      <ellipse cx="93" cy="108" rx="9" ry="7" fill="#FCF9F4" stroke="#4A3F38" stroke-width="2.2"/>
      <!-- Mini Camera -->
      <rect x="52" y="98" width="36" height="24" rx="7" fill="#5B95C9" stroke="#4A3F38" stroke-width="2.2"/>
      <rect x="61" y="93" width="14" height="6" rx="2.5" fill="#7FB5E6" stroke="#4A3F38" stroke-width="2"/>
      <circle cx="70" cy="110" r="7.5" fill="#FFFFFF" stroke="#4A3F38" stroke-width="2"/>
      <circle cx="70" cy="110" r="4" fill="#2E4A66"/>
      <circle cx="81" cy="103" r="2" fill="#FFF3B0"/>
    `
    : `
      <ellipse cx="47" cy="113" rx="10" ry="7.5" fill="#FCF9F4" stroke="#4A3F38" stroke-width="2.2"/>
      <ellipse cx="93" cy="113" rx="10" ry="7.5" fill="#FCF9F4" stroke="#4A3F38" stroke-width="2.2"/>
      <circle cx="44" cy="114" r="1.5" fill="#E8B8C0"/>
      <circle cx="48" cy="112" r="1.5" fill="#E8B8C0"/>
      <circle cx="92" cy="112" r="1.5" fill="#E8B8C0"/>
      <circle cx="96" cy="114" r="1.5" fill="#E8B8C0"/>
    `;

  return `
    <svg class="cat-svg cat-langlang cat-act-${action}" width="${size}" height="${size}" viewBox="0 0 140 140" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="卡通浪浪">
      <defs>
        <linearGradient id="${uid}Fur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FFFFFF"/>
          <stop offset="75%" stop-color="#FAF6F0"/>
          <stop offset="100%" stop-color="#EFE9E0"/>
        </linearGradient>
        <linearGradient id="${uid}Eye" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#69A7DF"/>
          <stop offset="100%" stop-color="#B9E0FA"/>
        </linearGradient>
        <linearGradient id="${uid}Cap" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="rgba(220,238,255,0.55)"/>
          <stop offset="100%" stop-color="rgba(165,206,242,0.32)"/>
        </linearGradient>
      </defs>

      <!-- Breathing Halo when in breathe mode -->
      ${action === 'breathe' ? `<circle class="cat-breathe-ring" cx="70" cy="76" r="54" fill="none" stroke="#6FA9DC" stroke-width="3" stroke-dasharray="6 5" opacity="0.55"/>` : ''}

      <!-- Tail -->
      <g class="cat-tail-wag">
        <path d="M101 108 Q125 104 123 85 Q122 76 115 79" fill="none" stroke="#F6F1EA" stroke-width="11" stroke-linecap="round"/>
        <path d="M101 108 Q125 104 123 85 Q122 76 115 79" fill="none" stroke="#4A3F38" stroke-width="2.2" stroke-linecap="round"/>
      </g>

      <!-- Whole Body Group (bounces/breathes) -->
      <g class="cat-body-motion">
        <!-- Fluffy Body + Blue-Trimmed Fuzzy Vest -->
        <ellipse cx="70" cy="104" rx="34" ry="25" fill="url(#${uid}Fur)" stroke="#4A3F38" stroke-width="2.4"/>
        <!-- Fuzzy Vest Base -->
        <path d="M40 94 Q70 86 100 94 Q103 114 94 124 Q70 129 46 124 Q37 114 40 94 Z" fill="#F8F9FB" stroke="#4A3F38" stroke-width="2"/>
        <!-- Signature Sky-Blue Fluffy Trim Collar & Armhole Bands -->
        <path d="M43 92 Q70 103 97 92" fill="none" stroke="#79ACD9" stroke-width="7.5" stroke-linecap="round"/>
        <path d="M43 92 Q70 103 97 92" fill="none" stroke="#5B91C2" stroke-width="1.6" stroke-dasharray="3 4" stroke-linecap="round"/>
        <path d="M40 102 Q48 110 43 120" fill="none" stroke="#79ACD9" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M100 102 Q92 110 97 120" fill="none" stroke="#79ACD9" stroke-width="5.5" stroke-linecap="round"/>

        <!-- Head + Fluffy British Shorthair Cheeks -->
        <g class="cat-head-motion">
          <!-- Left Ear -->
          <g class="cat-ear-l">
            <path d="M36 53 L32 25 Q46 28 56 41 Z" fill="#F9F5EE" stroke="#4A3F38" stroke-width="2.4" stroke-linejoin="round"/>
            <path d="M34 31 L32 25 L39 27 Z" fill="#C9BEB4"/>
            <path d="M39 48 L37 32 L50 41 Z" fill="#F2C9CF"/>
          </g>
          <!-- Right Ear -->
          <g class="cat-ear-r">
            <path d="M104 53 L108 25 Q94 28 84 41 Z" fill="#F9F5EE" stroke="#4A3F38" stroke-width="2.4" stroke-linejoin="round"/>
            <path d="M106 31 L108 25 L101 27 Z" fill="#C9BEB4"/>
            <path d="M101 48 L103 32 L90 41 Z" fill="#F2C9CF"/>
          </g>

          <!-- Chubby Round Face -->
          <path d="M31 64 C31 41 49 34 70 34 C91 34 109 41 109 64 C109 82 95 92 70 92 C45 92 31 82 31 64 Z" fill="url(#${uid}Fur)" stroke="#4A3F38" stroke-width="2.4"/>
          <!-- Subtle silver-shaded forehead tuft -->
          <path d="M64 36 Q70 42 76 36" fill="none" stroke="#D5CCC2" stroke-width="2.4" stroke-linecap="round"/>

          <!-- Rosy Blush Cheeks -->
          <ellipse cx="42" cy="74" rx="6.5" ry="3.8" fill="#F5A8B4" opacity="0.52"/>
          <ellipse cx="98" cy="74" rx="6.5" ry="3.8" fill="#F5A8B4" opacity="0.52"/>

          <!-- Eyes -->
          ${eyesHtml}

          <!-- Pink Nose & Mouth -->
          <path d="M67 71.5 Q70 70 73 71.5 L70 74.5 Z" fill="#EB9AA5"/>
          ${mouthHtml}

          <!-- Whiskers -->
          <g stroke="#8C8077" stroke-width="1.4" stroke-linecap="round" opacity="0.8">
            <line x1="25" y1="68" x2="39" y2="70"/>
            <line x1="24" y1="75" x2="38" y2="75"/>
            <line x1="115" y1="68" x2="101" y2="70"/>
            <line x1="116" y1="75" x2="102" y2="75"/>
          </g>
        </g>

        <!-- Paws -->
        ${pawsHtml}

        <!-- Acrylic Space Capsule Bowl when Supervising -->
        ${showCapsule ? `
          <path d="M22 104 Q70 112 118 104 Q114 134 70 135 Q26 134 22 104 Z" fill="url(#${uid}Cap)" stroke="#8DB9E2" stroke-width="2.2"/>
          <ellipse cx="70" cy="104" rx="48" ry="6.5" fill="none" stroke="#9AC2E6" stroke-width="2.2"/>
          <path d="M38 117 Q54 126 70 126" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="0.72"/>
        ` : ''}
      </g>

      <!-- Sleepy Zzz -->
      ${action === 'sleepy' ? `
        <g class="cat-zzz" fill="#70ACE4" font-weight="800" font-size="13">
          <text x="104" y="34">Z</text>
          <text x="115" y="23" font-size="10">z</text>
        </g>
      ` : ''}

      <!-- Celebrate Sparkles -->
      ${isCelebrate ? `
        <g class="cat-sparkles" fill="#E5A93B">
          <text x="16" y="32" font-size="14">✦</text>
          <text x="112" y="30" font-size="16" fill="#58A87E">★</text>
          <text x="64" y="18" font-size="12" fill="#5B95C9">✨</text>
        </g>
      ` : ''}
    </svg>
  `;
}

/**
 * 波波 (Bobo) - Cute white & brown-tabby American Shorthair with amber eyes, honey-yellow bear vest & green wand
 * Actions: 'cheer' | 'cardio' | 'celebrate' | 'wall_angel' | 'happy' | 'sleepy' | 'peek' | 'coach'
 */
function renderBoboSVG(action = 'cheer', size = 128) {
  const uid = `b${++catSvgUid}`;
  const isSleepy = action === 'sleepy';
  const isHappy = action === 'happy';
  const isCelebrate = action === 'celebrate';
  const isCardio = action === 'cardio';
  const isWallAngel = action === 'wall_angel';
  const showWand = action === 'cheer' || action === 'cardio' || action === 'coach' || action === 'celebrate';

  const eyesHtml = isSleepy
    ? `
      <path d="M47 66 Q54 71 61 66" fill="none" stroke="#433832" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M79 66 Q86 71 93 66" fill="none" stroke="#433832" stroke-width="2.8" stroke-linecap="round"/>
    `
    : isHappy
    ? `
      <path d="M47 66 Q54 58 61 66" fill="none" stroke="#433832" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M79 66 Q86 58 93 66" fill="none" stroke="#433832" stroke-width="2.8" stroke-linecap="round"/>
    `
    : `
      <g class="cat-eyes-blink">
        <!-- Warm Golden-Amber Eyes -->
        <circle cx="54" cy="65" r="8" fill="#8C5312"/>
        <circle cx="54" cy="65.6" r="6.2" fill="url(#${uid}Eye)"/>
        <circle cx="54" cy="65" r="3.4" fill="#231910"/>
        <circle cx="51.6" cy="62.2" r="2.2" fill="#FFFFFF"/>
        <circle cx="56.4" cy="67.5" r="1.1" fill="#FFFFFF"/>

        <circle cx="86" cy="65" r="8" fill="#8C5312"/>
        <circle cx="86" cy="65.6" r="6.2" fill="url(#${uid}Eye)"/>
        <circle cx="86" cy="65" r="3.4" fill="#231910"/>
        <circle cx="83.6" cy="62.2" r="2.2" fill="#FFFFFF"/>
        <circle cx="88.4" cy="67.5" r="1.1" fill="#FFFFFF"/>
      </g>
    `;

  const pawsHtml = isWallAngel
    ? `
      <g class="cat-paw-angel-l">
        <path d="M44 96 Q24 84 26 60" fill="none" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round"/>
        <path d="M44 96 Q24 84 26 60" fill="none" stroke="#4A3F38" stroke-width="2.2" stroke-linecap="round"/>
        <ellipse cx="26" cy="58" rx="7" ry="6" fill="#FFFFFF" stroke="#4A3F38" stroke-width="2"/>
        <circle cx="26" cy="58" r="2.2" fill="#F2AEBA"/>
      </g>
      <g class="cat-paw-angel-r">
        <path d="M96 96 Q116 84 114 60" fill="none" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round"/>
        <path d="M96 96 Q116 84 114 60" fill="none" stroke="#4A3F38" stroke-width="2.2" stroke-linecap="round"/>
        <ellipse cx="114" cy="58" rx="7" ry="6" fill="#FFFFFF" stroke="#4A3F38" stroke-width="2"/>
        <circle cx="114" cy="58" r="2.2" fill="#F2AEBA"/>
      </g>
    `
    : isCardio
    ? `
      <g class="cat-cardio-paws">
        <ellipse cx="38" cy="103" rx="8" ry="10" transform="rotate(-28 38 103)" fill="#FFFFFF" stroke="#4A3F38" stroke-width="2.2"/>
        <ellipse cx="102" cy="95" rx="8" ry="10" transform="rotate(28 102 95)" fill="#FFFFFF" stroke="#4A3F38" stroke-width="2.2"/>
      </g>
    `
    : isCelebrate
    ? `
      <g class="cat-paw-cheer-l">
        <ellipse cx="35" cy="84" rx="8" ry="10.5" transform="rotate(-35 35 84)" fill="#FFFFFF" stroke="#4A3F38" stroke-width="2.2"/>
        <circle cx="33" cy="80" r="2.4" fill="#F2AEBA"/>
      </g>
      <g class="cat-paw-cheer-r">
        <ellipse cx="105" cy="84" rx="8" ry="10.5" transform="rotate(35 105 84)" fill="#FFFFFF" stroke="#4A3F38" stroke-width="2.2"/>
        <circle cx="107" cy="80" r="2.4" fill="#F2AEBA"/>
      </g>
    `
    : `
      <ellipse cx="47" cy="114" rx="9.5" ry="7" fill="#FFFFFF" stroke="#4A3F38" stroke-width="2.2"/>
      <ellipse cx="93" cy="114" rx="9.5" ry="7" fill="#FFFFFF" stroke="#4A3F38" stroke-width="2.2"/>
    `;

  return `
    <svg class="cat-svg cat-bobo cat-act-${action}" width="${size}" height="${size}" viewBox="0 0 140 140" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="卡通波波">
      <defs>
        <linearGradient id="${uid}Eye" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#D78A22"/>
          <stop offset="100%" stop-color="#F7CA5E"/>
        </linearGradient>
        <clipPath id="${uid}Clip">
          <path d="M32 65 C32 42 49 34 70 34 C91 34 108 42 108 65 C108 82 94 92 70 92 C46 92 32 82 32 65 Z"/>
        </clipPath>
      </defs>

      <!-- Green Cat Wand Toy (waving playfully!) -->
      ${showWand ? `
        <g class="cat-wand-wave">
          <path d="M103 98 Q123 72 126 38" fill="none" stroke="#58A87E" stroke-width="5.5" stroke-linecap="round"/>
          <path d="M103 98 Q123 72 126 38" fill="none" stroke="#367E59" stroke-width="1.6" stroke-dasharray="4 4" stroke-linecap="round"/>
          <circle cx="126" cy="34" r="7" fill="#77C69A" stroke="#367E59" stroke-width="1.8"/>
          <path d="M126 27 Q131 20 135 24" fill="none" stroke="#58A87E" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M124 27 Q119 20 115 24" fill="none" stroke="#58A87E" stroke-width="2.5" stroke-linecap="round"/>
        </g>
      ` : ''}

      <!-- Tail (brown tabby tip!) -->
      <g class="cat-tail-wag">
        <path d="M40 109 Q17 104 19 84 Q20 75 27 79" fill="none" stroke="#7A5B43" stroke-width="10" stroke-linecap="round"/>
        <path d="M40 109 Q17 104 19 84 Q20 75 27 79" fill="none" stroke="#4A3F38" stroke-width="2.2" stroke-linecap="round"/>
      </g>

      <g class="cat-body-motion">
        <!-- Body + Signature Cream & Honey-Yellow Bear Vest -->
        <ellipse cx="70" cy="105" rx="33" ry="24" fill="#FFFFFF" stroke="#4A3F38" stroke-width="2.4"/>
        <!-- Vest Body -->
        <path d="M41 93 Q70 86 99 93 Q102 115 93 124 Q70 128 47 124 Q38 115 41 93 Z" fill="#FBF0D3" stroke="#4A3F38" stroke-width="2"/>
        <!-- Honey-Yellow Fuzzy Collar & Trim -->
        <path d="M44 92 Q70 102 96 92" fill="none" stroke="#E5B24C" stroke-width="7" stroke-linecap="round"/>
        <path d="M41 102 Q48 110 44 120" fill="none" stroke="#E5B24C" stroke-width="5" stroke-linecap="round"/>
        <path d="M99 102 Q92 110 96 120" fill="none" stroke="#E5B24C" stroke-width="5" stroke-linecap="round"/>
        <!-- Cute Tiny Bear Motif on Vest -->
        <circle cx="70" cy="112" r="5.5" fill="#E3AD47"/>
        <circle cx="65.5" cy="107.5" r="2.2" fill="#E3AD47"/>
        <circle cx="74.5" cy="107.5" r="2.2" fill="#E3AD47"/>
        <circle cx="70" cy="113" r="1.5" fill="#FFF7E2"/>

        <!-- Head with Brown Tabby Cap & Cute White Blaze -->
        <g class="cat-head-motion">
          <!-- Ears (brown tabby outside, pink inside) -->
          <g class="cat-ear-l">
            <path d="M36 53 L32 23 Q47 27 57 40 Z" fill="#7D5E46" stroke="#4A3F38" stroke-width="2.4" stroke-linejoin="round"/>
            <path d="M40 48 L38 31 L50 40 Z" fill="#F4BCC4"/>
          </g>
          <g class="cat-ear-r">
            <path d="M104 53 L108 23 Q93 27 83 40 Z" fill="#7D5E46" stroke="#4A3F38" stroke-width="2.4" stroke-linejoin="round"/>
            <path d="M100 48 L102 31 L90 40 Z" fill="#F4BCC4"/>
          </g>

          <!-- White Face Base -->
          <path d="M32 65 C32 42 49 34 70 34 C91 34 108 42 108 65 C108 82 94 92 70 92 C46 92 32 82 32 65 Z" fill="#FFFFFF" stroke="#4A3F38" stroke-width="2.4"/>

          <!-- Brown Tabby Hair Cap Clipped to Face (matching Photo 2 & 3!) -->
          <g clip-path="url(#${uid}Clip)">
            <path d="M26 30 L114 30 L114 58 Q96 56 80 46 Q72 41 64 53 Q48 56 26 54 Z" fill="#7D5E46"/>
            <!-- Tabby Stripes -->
            <path d="M52 36 Q55 44 50 49" fill="none" stroke="#4A3628" stroke-width="2.6" stroke-linecap="round"/>
            <path d="M70 34 Q70 42 70 45" fill="none" stroke="#4A3628" stroke-width="2.6" stroke-linecap="round"/>
            <path d="M88 36 Q86 44 92 50" fill="none" stroke="#4A3628" stroke-width="2.6" stroke-linecap="round"/>
            <path d="M98 44 Q103 48 106 47" fill="none" stroke="#4A3628" stroke-width="2.2" stroke-linecap="round"/>
          </g>
          <!-- Re-stroke face outline neatly -->
          <path d="M32 65 C32 42 49 34 70 34 C91 34 108 42 108 65 C108 82 94 92 70 92 C46 92 32 82 32 65 Z" fill="none" stroke="#4A3F38" stroke-width="2.4"/>

          <!-- Blush -->
          <ellipse cx="43" cy="74" rx="6" ry="3.5" fill="#F5A4AE" opacity="0.52"/>
          <ellipse cx="97" cy="74" rx="6" ry="3.5" fill="#F5A4AE" opacity="0.52"/>

          <!-- Eyes -->
          ${eyesHtml}

          <!-- Cute Pink Nose & Happy Mouth -->
          <path d="M67 71.5 Q70 70 73 71.5 L70 74.5 Z" fill="#F094A2"/>
          <path d="M63 75 Q66.5 79.5 70 75 Q73.5 79.5 77 75" fill="none" stroke="#4A3F38" stroke-width="2.2" stroke-linecap="round"/>

          <!-- Whiskers -->
          <g stroke="#7A6D63" stroke-width="1.4" stroke-linecap="round" opacity="0.8">
            <line x1="25" y1="68" x2="39" y2="70"/>
            <line x1="24" y1="75" x2="38" y2="75"/>
            <line x1="115" y1="68" x2="101" y2="70"/>
            <line x1="116" y1="75" x2="102" y2="75"/>
          </g>
        </g>

        <!-- Paws -->
        ${pawsHtml}
      </g>

      ${isCardio ? `
        <g class="cat-sweat-spark" fill="#5B95C9">
          <path d="M22 48 Q18 54 22 57 Q26 54 22 48 Z"/>
          <text x="14" y="88" font-size="11" fill="#E5A93B">⚡</text>
        </g>
      ` : ''}

      ${isCelebrate ? `
        <g class="cat-sparkles" fill="#E5A93B">
          <text x="16" y="34" font-size="14">★</text>
          <text x="112" y="28" font-size="14" fill="#DF766B">♥</text>
        </g>
      ` : ''}
    </svg>
  `;
}

/* Spawn playful floating hearts / paw prints at click or target coordinates */
function spawnCatParticles(x, y, symbols = ['💕', '🐾', '✨'], count = 6) {
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'cat-particle';
    p.textContent = symbols[i % symbols.length];
    const dx = (Math.random() - 0.5) * 90;
    const dy = -45 - Math.random() * 55;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.setProperty('--dx', `${dx.toFixed(0)}px`);
    p.style.setProperty('--dy', `${dy.toFixed(0)}px`);
    p.style.animationDelay = `${(i * 0.04).toFixed(2)}s`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 950);
  }
}
