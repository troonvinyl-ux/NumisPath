export const controls:readonly {id:string;label:string;expectedCount:number;description:string}[] = [
  {
    "id": "red-black-control",
    "label": "00 · Basic control — black circle on red",
    "expectedCount": 31417,
    "description": "Black circle on solid red"
  },
  {
    "id": "control-square-red",
    "label": "C01 · Black square on red",
    "expectedCount": 32761,
    "description": "Black square on solid red"
  },
  {
    "id": "control-hexagon-red",
    "label": "C02 · Black hexagon on red",
    "expectedCount": 25961,
    "description": "Black hexagon on solid red"
  },
  {
    "id": "control-grey-red",
    "label": "C03 · Grey circle on red",
    "expectedCount": 31417,
    "description": "Flat grey circle on solid red"
  },
  {
    "id": "control-textured-grey-red",
    "label": "C04 · Textured grey circle on red",
    "expectedCount": 31417,
    "description": "Textured grey circle on solid red"
  },
  {
    "id": "control-silver-red",
    "label": "C05 · Synthetic silver-like relief on red",
    "expectedCount": 31417,
    "description": "Synthetic coin-like engraved silver relief on solid red"
  },
  {
    "id": "control-silver-textured",
    "label": "C06 · Same silver-like relief on textured surface",
    "expectedCount": 31417,
    "description": "The identical silver-like foreground on a deliberately textured backdrop"
  },
  {
    "id": "control-irregular-bronze-red",
    "label": "C07 · Irregular bronze-like shape on red",
    "expectedCount": 26370,
    "description": "Off-centre irregular bronze-like shape on solid red"
  },
  {
    "id": "control-irregular-bronze-textured",
    "label": "C08 · Same bronze-like shape on textured surface",
    "expectedCount": 26370,
    "description": "The identical irregular foreground on a deliberately textured backdrop"
  }
];
export const controlFor=(id:string)=>controls.find(item=>item.id===id);
export const samples = [
  ...controls.map(({id,label})=>[id,label] as const),
  [
    "01",
    "10 cent · bright on wood"
  ],
  [
    "02",
    "1 cent · dark on light surface"
  ],
  [
    "03",
    "1 euro · low contrast on wood"
  ],
  [
    "04",
    "20 cent · shadows and nearby coins"
  ],
  [
    "05",
    "2 cent · speckled surface"
  ],
  [
    "06",
    "2 euro · tightly framed"
  ],
  [
    "07",
    "50 cent · dark background"
  ],
  [
    "08",
    "5 cent · adjacent coins"
  ],
  [
    "09",
    "1 euro · dark wood and nearby coin"
  ],
  [
    "10",
    "2 euro · reflective and close-up"
  ]
] as const;

