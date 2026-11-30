import type {
  Product,
  ProductSizeGuideColumn,
  ProductSizeGuideRow,
  SportCategorySlug,
} from '../types';

export type MeasurementUnit = 'cm' | 'in';

export type SizeGuideColumn = ProductSizeGuideColumn;
export type SizeGuideRow = ProductSizeGuideRow;

export interface SizeGuideChart {
  id: string;
  category: SportCategorySlug;
  categoryLabel: string;
  title: string;
  subtitle: string;
  keywords: string[];
  supportsUnitToggle: boolean;
  columns: SizeGuideColumn[];
  rows: SizeGuideRow[];
  howToMeasure: string[];
  fitNote: string;
}

export const SPORT_SIZE_GUIDE_CHARTS: SizeGuideChart[] = [
  // CRICKET
  {
    id: 'cricket-bats',
    category: 'cricket',
    categoryLabel: 'Cricket',
    title: 'Cricket Bats (Handle & Blade Sizing)',
    subtitle: 'Match bat handle length and blade size to batter height and stance reach.',
    keywords: ['bat', 'willow', 'sh', 'lh', 'handle'],
    supportsUnitToggle: true,
    columns: [
      { key: 'size', label: 'Bat Size' },
      { key: 'height', label: 'Player Height', convertible: true },
      { key: 'batLength', label: 'Total Length', convertible: true },
      { key: 'bladeWidth', label: 'Blade Width', convertible: true },
      { key: 'weight', label: 'Typical Weight' },
    ],
    rows: [
      {
        size: 'Harrow (Junior)',
        values: {
          height: { cm: '163–168 cm', in: '64–66 in' },
          batLength: { cm: '83.2 cm', in: '32.8 in' },
          bladeWidth: { cm: '10.5 cm', in: '4.1 in' },
          weight: '1,080–1,140 g',
        },
      },
      {
        size: 'Short Handle (SH)',
        values: {
          height: { cm: '168–185 cm', in: '66–73 in' },
          batLength: { cm: '85.1 cm', in: '33.5 in' },
          bladeWidth: { cm: '10.8 cm', in: '4.25 in' },
          weight: '1,160–1,210 g',
        },
      },
      {
        size: 'Long Handle (LH)',
        values: {
          height: { cm: '185 cm+', in: '73 in+' },
          batLength: { cm: '87.3 cm', in: '34.4 in' },
          bladeWidth: { cm: '10.8 cm', in: '4.25 in' },
          weight: '1,180–1,230 g',
        },
      },
    ],
    howToMeasure: [
      'Stand upright in batting shoes without pads and measure total height from floor to crown.',
      'Short Handle (SH) fits most club batters between 5ft 6in and 6ft 1in; Long Handle (LH) adds extra reach for taller batters.',
      'Check pickup weight preference: lighter 1,160g profiles favour fast wrists and tape-tennis play, while 1,190g+ suits heavy leather drives.',
    ],
    fitNote: 'MCC maximum legal blade width is 10.8 cm (4.25 in). All GoPlay adult bats comply with standard regulations.',
  },
  {
    id: 'cricket-protective',
    category: 'cricket',
    categoryLabel: 'Cricket',
    title: 'Cricket Batting Gloves & Leg Guards (Pads)',
    subtitle: 'Hand span and shin-to-knee measurements for protective cricket gear.',
    keywords: ['glove', 'gloves', 'pad', 'pads', 'leg guard', 'adult rh', 'adult lh', 'youth'],
    supportsUnitToggle: true,
    columns: [
      { key: 'size', label: 'Size Option' },
      { key: 'handLength', label: 'Palm-to-Tip (Gloves)', convertible: true },
      { key: 'shinLength', label: 'Instep-to-Knee (Pads)', convertible: true },
      { key: 'recommendedFor', label: 'Recommended Fit' },
    ],
    rows: [
      {
        size: 'Youth / Junior',
        values: {
          handLength: { cm: '16.5–18.0 cm', in: '6.5–7.1 in' },
          shinLength: { cm: '36–40 cm', in: '14.2–15.7 in' },
          recommendedFor: 'Ages 11–14 · Compact hands & legs',
        },
      },
      {
        size: 'Adult RH (Right-Hand)',
        values: {
          handLength: { cm: '18.5–20.5 cm', in: '7.3–8.1 in' },
          shinLength: { cm: '41–46 cm', in: '16.1–18.1 in' },
          recommendedFor: 'Right-hand batters (extra lead-thumb padding)',
        },
      },
      {
        size: 'Adult LH (Left-Hand)',
        values: {
          handLength: { cm: '18.5–20.5 cm', in: '7.3–8.1 in' },
          shinLength: { cm: '41–46 cm', in: '16.1–18.1 in' },
          recommendedFor: 'Left-hand batters (mirrored finger protection)',
        },
      },
      {
        size: 'Adult (Pads / Standard)',
        values: {
          handLength: { cm: '18.5–21.0 cm', in: '7.3–8.3 in' },
          shinLength: { cm: '41–47 cm', in: '16.1–18.5 in' },
          recommendedFor: 'Senior club & university batters',
        },
      },
    ],
    howToMeasure: [
      'For Gloves: Measure straight from the wrist crease to the tip of your middle finger.',
      'For Batting Pads: Sit at 90 degrees and measure from the top of your shoe instep to the centre of your kneecap.',
    ],
    fitNote: 'RH batting gloves reinforce the left lead hand fingers; LH batting gloves mirror reinforcement for left-handed batters.',
  },

  // FOOTBALL
  {
    id: 'football-boots',
    category: 'football',
    categoryLabel: 'Football',
    title: 'Football Boots (EU / UK / US Footwear)',
    subtitle: 'True-to-foot length chart for turf and firm-ground football boots.',
    keywords: ['boot', 'boots', 'shoe', 'cleat', 'turf', 'fg', 'eu 40', 'eu 41', 'eu 42', 'eu 43', 'eu 44'],
    supportsUnitToggle: true,
    columns: [
      { key: 'size', label: 'EU Size' },
      { key: 'uk', label: 'UK Size' },
      { key: 'us', label: 'US (Men)' },
      { key: 'footLength', label: 'Foot Length', convertible: true },
    ],
    rows: [
      {
        size: 'EU 40',
        values: { uk: 'UK 6', us: 'US 7', footLength: { cm: '25.0 cm', in: '9.8 in' } },
      },
      {
        size: 'EU 41',
        values: { uk: 'UK 7', us: 'US 8', footLength: { cm: '25.8 cm', in: '10.2 in' } },
      },
      {
        size: 'EU 42',
        values: { uk: 'UK 7.5', us: 'US 8.5', footLength: { cm: '26.5 cm', in: '10.4 in' } },
      },
      {
        size: 'EU 43',
        values: { uk: 'UK 8.5', us: 'US 9.5', footLength: { cm: '27.3 cm', in: '10.7 in' } },
      },
      {
        size: 'EU 44',
        values: { uk: 'UK 9.5', us: 'US 10.5', footLength: { cm: '28.0 cm', in: '11.0 in' } },
      },
    ],
    howToMeasure: [
      'Place your heel lightly against a wall on a flat sheet of paper while wearing match football socks.',
      'Mark the tip of your longest toe and measure heel-to-toe distance.',
      'Add 0.5 cm clearance if you have wider forefeet or prefer thicker grip socks.',
    ],
    fitNote: 'Knit-collar boots mould snugly around the midfoot after 1–2 sessions; stay true to exact cm length for locked-in touch.',
  },
  {
    id: 'football-shinguards',
    category: 'football',
    categoryLabel: 'Football',
    title: 'Football Shin Guards & Protective Gear',
    subtitle: 'Player height and shin bone coverage sizing for match protection.',
    keywords: ['shin', 'guard', 'sleeve', '155', '175'],
    supportsUnitToggle: true,
    columns: [
      { key: 'size', label: 'Guard Size' },
      { key: 'playerHeight', label: 'Player Height', convertible: true },
      { key: 'plateHeight', label: 'Shell Length', convertible: true },
      { key: 'calfCircumference', label: 'Sleeve Calf Fit', convertible: true },
    ],
    rows: [
      {
        size: 'S (135–155cm)',
        values: {
          playerHeight: { cm: '135–155 cm', in: '53–61 in' },
          plateHeight: { cm: '16.5 cm', in: '6.5 in' },
          calfCircumference: { cm: '27–32 cm', in: '10.6–12.6 in' },
        },
      },
      {
        size: 'M (155–175cm)',
        values: {
          playerHeight: { cm: '155–175 cm', in: '61–69 in' },
          plateHeight: { cm: '18.5 cm', in: '7.3 in' },
          calfCircumference: { cm: '31–37 cm', in: '12.2–14.6 in' },
        },
      },
      {
        size: 'L (175cm+)',
        values: {
          playerHeight: { cm: '175–195 cm', in: '69–77 in' },
          plateHeight: { cm: '20.5 cm', in: '8.1 in' },
          calfCircumference: { cm: '36–43 cm', in: '14.2–16.9 in' },
        },
      },
    ],
    howToMeasure: [
      'Match your standing height first, then verify the shell sits at least 4 cm above your ankle bone and 4 cm below your knee.',
      'Measure the widest point of your calf to ensure the compression sleeve holds cleanly without pinching.',
    ],
    fitNote: 'Low-profile carbon-shell guards are designed to cover ~70% of the shin tibia while preserving ankle mobility.',
  },

  // BADMINTON & TENNIS
  {
    id: 'badminton-tennis-grips',
    category: 'badminton-tennis',
    categoryLabel: 'Badminton & Tennis',
    title: 'Tennis & Badminton Racket Grip Sizing',
    subtitle: 'Grip circumference and palm-crease measurement guide for control and wrist comfort.',
    keywords: ['grip', 'l2', 'l3', 'g4', 'g5', 'tennis', 'badminton', 'racket'],
    supportsUnitToggle: true,
    columns: [
      { key: 'size', label: 'Grip Code' },
      { key: 'circumference', label: 'Grip Circumference', convertible: true },
      { key: 'palmSpan', label: 'Palm Crease to Ring Tip', convertible: true },
      { key: 'discipline', label: 'Sport / Feel' },
    ],
    rows: [
      {
        size: 'Grip L2 (4 1/4)',
        values: {
          circumference: { cm: '10.8 cm', in: '4.25 in' },
          palmSpan: { cm: '10.5–11.4 cm', in: '4.1–4.5 in' },
          discipline: 'Tennis · Whippy wrist spin & smaller hands',
        },
      },
      {
        size: 'Grip L3 (4 3/8)',
        values: {
          circumference: { cm: '11.1 cm', in: '4.38 in' },
          palmSpan: { cm: '11.4–12.4 cm', in: '4.5–4.9 in' },
          discipline: 'Tennis · Most common adult men/club size',
        },
      },
      {
        size: 'Badminton G5',
        values: {
          circumference: { cm: '8.1 cm', in: '3.19 in' },
          palmSpan: { cm: '9.5–11.5 cm', in: '3.7–4.5 in' },
          discipline: 'Badminton · Standard fast finger-power grip',
        },
      },
      {
        size: 'Badminton G4',
        values: {
          circumference: { cm: '8.4 cm', in: '3.31 in' },
          palmSpan: { cm: '11.5 cm+', in: '4.5 in+' },
          discipline: 'Badminton · Fuller palm stability',
        },
      },
    ],
    howToMeasure: [
      'Hold your playing hand open and measure from the middle lateral palm crease up to the tip of your ring finger.',
      'When gripping the handle normally, roughly one index-finger width (~1 cm) should fit between fingertips and palm.',
    ],
    fitNote: 'If between two grip sizes, pick the smaller size (e.g., L2 or G5) and build up ~1.5 mm with a single PU overgrip.',
  },

  // GYM & FITNESS
  {
    id: 'gym-belts',
    category: 'gym-fitness',
    categoryLabel: 'Gym & Fitness',
    title: 'Powerlifting & Training Belts',
    subtitle: 'Mid-torso waist circumference measured over your navel while braced.',
    keywords: ['belt', 'lever', 'powerlifting', '26–31', '30–35', '34–39'],
    supportsUnitToggle: true,
    columns: [
      { key: 'size', label: 'Belt Size' },
      { key: 'waist', label: 'Waist (At Navel)', convertible: true },
      { key: 'leverRange', label: 'Usable Notch Holes', convertible: true },
      { key: 'fitNotes', label: 'Brace Fit' },
    ],
    rows: [
      {
        size: 'S (26–31")',
        values: {
          waist: { cm: '66–79 cm', in: '26–31 in' },
          leverRange: { cm: '64–81 cm', in: '25–32 in' },
          fitNotes: 'Lightweight lifters & lean midsections',
        },
      },
      {
        size: 'M (30–35")',
        values: {
          waist: { cm: '76–89 cm', in: '30–35 in' },
          leverRange: { cm: '74–91 cm', in: '29–36 in' },
          fitNotes: 'Most common athletic & club build',
        },
      },
      {
        size: 'L (34–39")',
        values: {
          waist: { cm: '86–99 cm', in: '34–39 in' },
          leverRange: { cm: '84–102 cm', in: '33–40 in' },
          fitNotes: 'Heavyweight & bulk-phase clearance',
        },
      },
    ],
    howToMeasure: [
      'Do NOT use jeans waist size. Wrap a flexible tape horizontally around your torso directly across your belly button.',
      'Measure while wearing a normal gym t-shirt and taking a light abdominal breath.',
    ],
    fitNote: '10mm suede-lined leather belts break in over 3–4 squat/deadlift sessions; choose the size where your navel sits near the middle holes.',
  },
  {
    id: 'gym-gloves',
    category: 'gym-fitness',
    categoryLabel: 'Gym & Fitness',
    title: 'Gym Lifting & Cross-Training Gloves',
    subtitle: 'Knuckle circumference sizing for bar grip comfort without bunching.',
    keywords: ['glove', 'lifting', 'wrist-wrap', 'm', 'l', 'xl'],
    supportsUnitToggle: true,
    columns: [
      { key: 'size', label: 'Glove Size' },
      { key: 'palmCirc', label: 'Knuckle Circumference', convertible: true },
      { key: 'handLength', label: 'Wrist to Middle Tip', convertible: true },
      { key: 'wrapFit', label: 'Wrist Wrap' },
    ],
    rows: [
      {
        size: 'S',
        values: {
          palmCirc: { cm: '17.5–19.0 cm', in: '6.9–7.5 in' },
          handLength: { cm: '16.5–17.8 cm', in: '6.5–7.0 in' },
          wrapFit: '40 cm · Snug wrist lock',
        },
      },
      {
        size: 'M',
        values: {
          palmCirc: { cm: '19.0–21.0 cm', in: '7.5–8.3 in' },
          handLength: { cm: '17.8–19.2 cm', in: '7.0–7.6 in' },
          wrapFit: '40 cm · Standard wrist lock',
        },
      },
      {
        size: 'L',
        values: {
          palmCirc: { cm: '21.0–23.0 cm', in: '8.3–9.1 in' },
          handLength: { cm: '19.2–20.5 cm', in: '7.6–8.1 in' },
          wrapFit: '40 cm · Full wrap coverage',
        },
      },
      {
        size: 'XL',
        values: {
          palmCirc: { cm: '23.0–25.0 cm', in: '9.1–9.8 in' },
          handLength: { cm: '20.5–22.0 cm', in: '8.1–8.7 in' },
          wrapFit: '40 cm · Broad palm & wrist',
        },
      },
    ],
    howToMeasure: [
      'Wrap a soft measuring tape around your dominant hand across the widest part of the knuckles (excluding the thumb).',
      'Make a loose fist to check comfort—if right on the upper limit, size up to prevent palm seam pinching on pull-ups.',
    ],
    fitNote: 'Integrated wrist wraps allow adjustable tension regardless of hand size.',
  },

  // RUNNING
  {
    id: 'running-footwear-socks',
    category: 'running',
    categoryLabel: 'Running',
    title: 'Running Socks & Footwear Sizing',
    subtitle: 'Arch-compression fit and EU shoe size pairing for blister-free road runs.',
    keywords: ['sock', 'socks', 'shoe', 'eu 39', 'eu 42', 'eu 43', 'eu 46', 'arch'],
    supportsUnitToggle: true,
    columns: [
      { key: 'size', label: 'Size Range' },
      { key: 'uk', label: 'UK Equivalent' },
      { key: 'footLength', label: 'Foot Length', convertible: true },
      { key: 'compression', label: 'Arch Support' },
    ],
    rows: [
      {
        size: 'EU 35–38',
        values: {
          uk: 'UK 3–5',
          footLength: { cm: '22.0–24.2 cm', in: '8.7–9.5 in' },
          compression: 'Compact midfoot wrap',
        },
      },
      {
        size: 'EU 39–42',
        values: {
          uk: 'UK 5.5–8',
          footLength: { cm: '24.5–26.8 cm', in: '9.6–10.6 in' },
          compression: 'Balanced arch lock',
        },
      },
      {
        size: 'EU 43–46',
        values: {
          uk: 'UK 8.5–11',
          footLength: { cm: '27.0–29.5 cm', in: '10.6–11.6 in' },
          compression: 'Extended heel & toe box',
        },
      },
    ],
    howToMeasure: [
      'Match to your everyday running shoe EU size or measure heel-to-toe length standing flat.',
      'For long humid runs (10K+), avoid oversized socks that bunch inside the toe box.',
    ],
    fitNote: 'Targeted arch compression bands stretch up to 15% while maintaining heel-tab alignment.',
  },

  // SPORTSWEAR
  {
    id: 'sportswear-tops',
    category: 'sportswear',
    categoryLabel: 'Sportswear',
    title: 'Jerseys, Base Layers & Shells (Tops)',
    subtitle: 'Athletic cut garment measurements tailored for humid training conditions.',
    keywords: ['jersey', 'base layer', 'windbreaker', 'jacket', 'top', 's', 'xxl'],
    supportsUnitToggle: true,
    columns: [
      { key: 'size', label: 'Size' },
      { key: 'chest', label: 'Chest (Full)', convertible: true },
      { key: 'length', label: 'Garment Length', convertible: true },
      { key: 'shoulder', label: 'Shoulder Width', convertible: true },
    ],
    rows: [
      {
        size: 'S',
        values: {
          chest: { cm: '94–99 cm', in: '37–39 in' },
          length: { cm: '68 cm', in: '26.8 in' },
          shoulder: { cm: '43 cm', in: '16.9 in' },
        },
      },
      {
        size: 'M',
        values: {
          chest: { cm: '100–105 cm', in: '39.4–41.3 in' },
          length: { cm: '70.5 cm', in: '27.8 in' },
          shoulder: { cm: '45 cm', in: '17.7 in' },
        },
      },
      {
        size: 'L',
        values: {
          chest: { cm: '106–111 cm', in: '41.7–43.7 in' },
          length: { cm: '73 cm', in: '28.7 in' },
          shoulder: { cm: '47 cm', in: '18.5 in' },
        },
      },
      {
        size: 'XL',
        values: {
          chest: { cm: '112–118 cm', in: '44.1–46.5 in' },
          length: { cm: '75.5 cm', in: '29.7 in' },
          shoulder: { cm: '49.5 cm', in: '19.5 in' },
        },
      },
      {
        size: 'XXL',
        values: {
          chest: { cm: '119–125 cm', in: '46.9–49.2 in' },
          length: { cm: '78 cm', in: '30.7 in' },
          shoulder: { cm: '52 cm', in: '20.5 in' },
        },
      },
    ],
    howToMeasure: [
      'Chest: Measure horizontally around the fullest part of your chest under the arms.',
      'Length: Measure from the highest point of the shoulder seam straight down to the hem.',
      'Compression base layers fit close to skin; choose your regular size for second-skin support or size up for a relaxed fit.',
    ],
    fitNote: 'GoPlay Apparel tops follow standard Bangladeshi/Asian-export athletic grading. Size up if you prefer loose streetwear drape.',
  },
  {
    id: 'sportswear-shorts',
    category: 'sportswear',
    categoryLabel: 'Sportswear',
    title: 'Training Shorts & Bottoms',
    subtitle: 'Waist, hip, and 7-inch outseam fit guide for court, turf, and gym.',
    keywords: ['short', 'shorts', '7-inch', 'inseam', 'bottom'],
    supportsUnitToggle: true,
    columns: [
      { key: 'size', label: 'Size' },
      { key: 'waist', label: 'Waist', convertible: true },
      { key: 'hip', label: 'Hip', convertible: true },
      { key: 'outseam', label: 'Outseam Length', convertible: true },
    ],
    rows: [
      {
        size: 'S',
        values: {
          waist: { cm: '71–76 cm', in: '28–30 in' },
          hip: { cm: '92–97 cm', in: '36.2–38.2 in' },
          outseam: { cm: '43 cm', in: '17.0 in' },
        },
      },
      {
        size: 'M',
        values: {
          waist: { cm: '77–83 cm', in: '30.5–32.5 in' },
          hip: { cm: '98–103 cm', in: '38.6–40.6 in' },
          outseam: { cm: '45 cm', in: '17.7 in' },
        },
      },
      {
        size: 'L',
        values: {
          waist: { cm: '84–90 cm', in: '33–35.5 in' },
          hip: { cm: '104–110 cm', in: '40.9–43.3 in' },
          outseam: { cm: '47 cm', in: '18.5 in' },
        },
      },
      {
        size: 'XL',
        values: {
          waist: { cm: '91–98 cm', in: '36–38.5 in' },
          hip: { cm: '111–117 cm', in: '43.7–46.1 in' },
          outseam: { cm: '49 cm', in: '19.3 in' },
        },
      },
    ],
    howToMeasure: [
      'Measure around your natural waist just above the hip bone where your training waistband rests.',
      '4-way stretch woven fabric offers generous squat and sprint clearance at the thighs.',
    ],
    fitNote: 'Elasticated waistband with internal drawcord stretches ±4 cm comfortably.',
  },

  // SWIMMING & OUTDOOR
  {
    id: 'swimming-outdoor-fit',
    category: 'swimming-outdoor',
    categoryLabel: 'Swimming & Outdoor',
    title: 'Swimwear, Caps & Pool Fit Guide',
    subtitle: 'Head circumference and aquatic apparel sizing for lap swimming and outdoor sessions.',
    keywords: ['swim', 'goggle', 'cap', 'aqua', 'pool'],
    supportsUnitToggle: true,
    columns: [
      { key: 'size', label: 'Size' },
      { key: 'headCirc', label: 'Head Circumference', convertible: true },
      { key: 'chest', label: 'Swimwear Chest', convertible: true },
      { key: 'waist', label: 'Swimwear Waist', convertible: true },
    ],
    rows: [
      {
        size: 'S / Youth',
        values: {
          headCirc: { cm: '51–54 cm', in: '20.1–21.3 in' },
          chest: { cm: '86–92 cm', in: '33.9–36.2 in' },
          waist: { cm: '70–75 cm', in: '27.6–29.5 in' },
        },
      },
      {
        size: 'M / Adult Universal',
        values: {
          headCirc: { cm: '54–58 cm', in: '21.3–22.8 in' },
          chest: { cm: '93–100 cm', in: '36.6–39.4 in' },
          waist: { cm: '76–83 cm', in: '29.9–32.7 in' },
        },
      },
      {
        size: 'L',
        values: {
          headCirc: { cm: '58–61 cm', in: '22.8–24.0 in' },
          chest: { cm: '101–108 cm', in: '39.8–42.5 in' },
          waist: { cm: '84–91 cm', in: '33.1–35.8 in' },
        },
      },
    ],
    howToMeasure: [
      'For Swim Caps: Measure around the forehead about 1.5 cm above eyebrows and ears.',
      'Swimwear is designed for low-drag hydrodynamic fit; size up if between sizes for casual pool wear.',
    ],
    fitNote: 'HydroView goggles include S/M/L interchangeable nose bridges to tailor spacing.',
  },

  // SPORTS TECH & RECOVERY
  {
    id: 'tech-recovery-fit',
    category: 'tech-recovery',
    categoryLabel: 'Sports Tech & Recovery',
    title: 'Recovery Sleeves, Braces & Roller Sizing',
    subtitle: 'Joint circumference and foam roller coverage guidelines for muscle recovery.',
    keywords: ['recovery', 'sleeve', 'brace', 'roller', 'wrap', 'strap'],
    supportsUnitToggle: true,
    columns: [
      { key: 'size', label: 'Size' },
      { key: 'jointCirc', label: 'Knee / Calf Circumference', convertible: true },
      { key: 'wristBand', label: 'Wearable Strap Range', convertible: true },
      { key: 'recommendedUse', label: 'Application' },
    ],
    rows: [
      {
        size: 'S / M',
        values: {
          jointCirc: { cm: '30–36 cm', in: '11.8–14.2 in' },
          wristBand: { cm: '14.5–18.5 cm', in: '5.7–7.3 in' },
          recommendedUse: 'Targeted compression & lighter builds',
        },
      },
      {
        size: 'L / XL',
        values: {
          jointCirc: { cm: '37–44 cm', in: '14.6–17.3 in' },
          wristBand: { cm: '18.5–22.5 cm', in: '7.3–8.9 in' },
          recommendedUse: 'Full quad/calf wrap & broad wrists',
        },
      },
    ],
    howToMeasure: [
      'Measure compression sleeves slightly flexed around the centre of the knee or widest calf muscle.',
      'For wrist straps and sports watches, wrap snugly one finger-width above the wrist bone.',
    ],
    fitNote: 'Compression gear should feel firmly supportive without restricting circulation or tingling.',
  },
];

export function hasSelectableSizes(product: Pick<Product, 'sizes'> | null | undefined): boolean {
  if (!product || !Array.isArray(product.sizes)) return false;
  const normalized = product.sizes.map((s) => s.trim()).filter(Boolean);
  return normalized.length > 1;
}

export function getSizeGuideChartsForCategory(category: SportCategorySlug): SizeGuideChart[] {
  const matching = SPORT_SIZE_GUIDE_CHARTS.filter((c) => c.category === category);
  return matching.length > 0 ? matching : [SPORT_SIZE_GUIDE_CHARTS[0]];
}

export function resolveDefaultSizeGuideChart(
  product: Pick<Product, 'category' | 'name' | 'sku' | 'sizes'>
): SizeGuideChart {
  const categoryCharts = getSizeGuideChartsForCategory(product.category);
  if (categoryCharts.length === 1) return categoryCharts[0];

  const searchable = `${product.name} ${product.sku} ${product.sizes.join(' ')}`.toLowerCase();
  let bestChart = categoryCharts[0];
  let bestScore = -1;

  for (const chart of categoryCharts) {
    let score = 0;
    for (const kw of chart.keywords) {
      if (searchable.includes(kw.toLowerCase())) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestChart = chart;
    }
  }

  return bestChart;
}

export function formatGuideValue(
  cell: string | { cm: string; in: string } | undefined,
  unit: MeasurementUnit
): string {
  if (!cell) return '—';
  if (typeof cell === 'string') return cell;
  return cell[unit];
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function matchProductSizeToRow(productSizes: string[], rowSize: string): string | null {
  const cleaned = productSizes.map((s) => s.trim()).filter(Boolean);
  const rowNorm = rowSize.trim().toLowerCase();
  const rowHead = rowNorm.split('(')[0].trim();

  // Pass 1: exact full match or exact head match (e.g., "S" === "S", "XL" === "XL")
  for (const raw of cleaned) {
    const pNorm = raw.toLowerCase();
    const pHead = pNorm.split('(')[0].trim();
    if (pNorm === rowNorm || pHead === rowHead) {
      return raw;
    }
  }

  // Pass 2: word-boundary match for multi-char labels (e.g., "Adult" vs "Adult (Pads / Standard)", "Youth" vs "Youth / Junior")
  for (const raw of cleaned) {
    const pNorm = raw.toLowerCase();
    const pHead = pNorm.split('(')[0].trim();
    if (pHead.length >= 3) {
      const pBoundary = new RegExp(`\\b${escapeRegExp(pHead)}\\b`, 'i');
      if (pBoundary.test(rowNorm)) return raw;
    }
    if (rowHead.length >= 3) {
      const rBoundary = new RegExp(`\\b${escapeRegExp(rowHead)}\\b`, 'i');
      if (rBoundary.test(pNorm)) return raw;
    }
  }

  return null;
}

export interface ResolvedProductSizeGuide {
  source: 'product' | 'category-default';
  customChart: SizeGuideChart | null;
  imageAsset: {
    url: string;
    alt: string;
    caption?: string;
  } | null;
  defaultView: 'table' | 'image';
  categoryFallbackChart: SizeGuideChart;
  categoryCharts: SizeGuideChart[];
}

export function hasProductSizeGuide(
  product: Pick<Product, 'sizes' | 'sizeGuide'> | null | undefined
): boolean {
  if (!product) return false;
  if (hasSelectableSizes(product)) return true;
  const sg = product.sizeGuide;
  if (!sg) return false;
  const hasTable = Boolean(sg.table && sg.table.columns.length > 0 && sg.table.rows.length > 0);
  const hasImage = Boolean(sg.imageUrl && sg.imageUrl.trim().length > 0);
  return hasTable || hasImage;
}

export function resolveProductSizeGuide(
  product: Pick<Product, 'category' | 'categoryLabel' | 'name' | 'sku' | 'sizes' | 'sizeGuide'>
): ResolvedProductSizeGuide {
  const categoryCharts = getSizeGuideChartsForCategory(product.category);
  const categoryFallbackChart = resolveDefaultSizeGuideChart(product);
  const sg = product.sizeGuide;

  const hasValidTable = Boolean(
    sg?.table && sg.table.columns.length > 0 && sg.table.rows.length > 0
  );
  const imageUrl = sg?.imageUrl?.trim();
  const hasValidImage = Boolean(imageUrl);

  const imageAsset = hasValidImage
    ? {
        url: imageUrl!,
        alt: sg?.imageAlt?.trim() || `${product.name} sizing diagram`,
        caption: sg?.imageCaption?.trim() || undefined,
      }
    : null;

  let customChart: SizeGuideChart | null = null;
  if (hasValidTable && sg?.table) {
    const hasConvertibleColumn = sg.table.columns.some((col) => col.convertible);
    customChart = {
      id: 'product-configured',
      category: product.category,
      categoryLabel: product.categoryLabel || categoryFallbackChart.categoryLabel,
      title: sg.title?.trim() || `${product.name} Size & Fit Spec`,
      subtitle:
        sg.subtitle?.trim() ||
        `Product-specific measurements for ${product.name}.`,
      keywords: [],
      supportsUnitToggle:
        sg.table.supportsUnitToggle !== undefined
          ? sg.table.supportsUnitToggle
          : hasConvertibleColumn,
      columns: sg.table.columns,
      rows: sg.table.rows,
      howToMeasure:
        sg.howToMeasure && sg.howToMeasure.length > 0
          ? sg.howToMeasure
          : categoryFallbackChart.howToMeasure,
      fitNote: sg.fitNote?.trim() || categoryFallbackChart.fitNote,
    };
  }

  return {
    source: hasValidTable || hasValidImage ? 'product' : 'category-default',
    customChart,
    imageAsset,
    defaultView: !hasValidTable && hasValidImage ? 'image' : 'table',
    categoryFallbackChart,
    categoryCharts,
  };
}

