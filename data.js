const CATEGORIES = [
  {
    "id": "A",
    "name": "Meat and butchery",
    "items": [
      {
        "id": "A1",
        "name": "Beef steak (nyama ya ng'ombe)",
        "quantity": "10 kg",
        "rate": "800/kg",
        "budget": 8000,
        "units": 10,
        "unit": "kg",
        "provided": false
      },
      {
        "id": "A2",
        "name": "Whole goat (mbuzi)",
        "quantity": "1 (target 12-15 kg dressed)",
        "rate": "18,000",
        "budget": 18000,
        "units": 1,
        "unit": "goat",
        "provided": true
      }
    ]
  },
  {
    "id": "B",
    "name": "Fresh vegetables and cooking ingredients",
    "items": [
      {
        "id": "B1",
        "name": "Tomatoes (nyanya)",
        "quantity": "10 kg",
        "rate": "60/kg",
        "budget": 600,
        "units": 10,
        "unit": "kg",
        "provided": false
      },
      {
        "id": "B2",
        "name": "Onions (vitunguu)",
        "quantity": "4 kg",
        "rate": "120/kg",
        "budget": 480,
        "units": 4,
        "unit": "kg",
        "provided": false
      },
      {
        "id": "B3",
        "name": "Potatoes (waru)",
        "quantity": "1½ buckets (approx. 15-25 kg)",
        "rate": "700/bucket",
        "budget": 1050,
        "units": 1.5,
        "unit": "bucket",
        "provided": false
      },
      {
        "id": "B4",
        "name": "Carrots (karoti)",
        "quantity": "6 kg",
        "rate": "100/kg",
        "budget": 600,
        "units": 6,
        "unit": "kg",
        "provided": false
      },
      {
        "id": "B5",
        "name": "Baby marrow (courgettes/zucchini)",
        "quantity": "3 kg",
        "rate": "120/kg",
        "budget": 360,
        "units": 3,
        "unit": "kg",
        "provided": false
      },
      {
        "id": "B6",
        "name": "Cabbage (kabichi)",
        "quantity": "3 pieces (approx. 3 kg)",
        "rate": "60/pc",
        "budget": 180,
        "units": 3,
        "unit": "piece",
        "provided": false
      },
      {
        "id": "B7",
        "name": "Sukuma wiki (collard greens)",
        "quantity": "8 bunches (approx. 2 kg)",
        "rate": "7.50/bunch",
        "budget": 60,
        "units": 8,
        "unit": "bunch",
        "provided": false
      },
      {
        "id": "B8",
        "name": "Kahurura (pumpkin leaves)",
        "quantity": "5 bunches (approx. 1-1.5 kg)",
        "rate": "20/bunch",
        "budget": 100,
        "units": 5,
        "unit": "bunch",
        "provided": false
      },
      {
        "id": "B9",
        "name": "Dhania (coriander)",
        "quantity": "5 bunches (approx. 250 g)",
        "rate": "20/bunch",
        "budget": 100,
        "units": 5,
        "unit": "bunch",
        "provided": false
      },
      {
        "id": "B10",
        "name": "Garlic (kitunguu saumu)",
        "quantity": "4 bulbs (approx. 200 g)",
        "rate": "20/bulb",
        "budget": 80,
        "units": 4,
        "unit": "bulb",
        "provided": false
      },
      {
        "id": "B11",
        "name": "Ginger (tangawizi)",
        "quantity": "¾ kg (750 g; confirm)",
        "rate": "Allowance",
        "budget": 100,
        "units": 0.75,
        "unit": "kg",
        "provided": false
      },
      {
        "id": "B12",
        "name": "Lemons (ndimu)",
        "quantity": "8-12 pieces (approx. 1 kg)",
        "rate": "150/kg",
        "budget": 150,
        "units": 1,
        "unit": "kg",
        "provided": false
      },
      {
        "id": "B13",
        "name": "Green chillies (pilipili kali)",
        "quantity": "Approx. 100 g",
        "rate": "50",
        "budget": 50,
        "units": 1,
        "unit": "100 g portion",
        "provided": false
      }
    ]
  },
  {
    "id": "C",
    "name": "Fruits",
    "items": [
      {
        "id": "C1",
        "name": "Watermelon (tikiti maji)",
        "quantity": "10 kg",
        "rate": "50/kg",
        "budget": 500,
        "units": 10,
        "unit": "kg",
        "provided": false
      },
      {
        "id": "C2",
        "name": "Pineapples (mananasi)",
        "quantity": "4 pieces (approx. 6 kg)",
        "rate": "200/pc",
        "budget": 800,
        "units": 4,
        "unit": "piece",
        "provided": false
      }
    ]
  },
  {
    "id": "D",
    "name": "Cereals and flour",
    "items": [
      {
        "id": "D1",
        "name": "Black beans (maharagwe meusi/njahi)",
        "quantity": "3 kg (confirm variety)",
        "rate": "250/kg",
        "budget": 750,
        "units": 3,
        "unit": "kg",
        "provided": false
      },
      {
        "id": "D2",
        "name": "Maize (mahindi)",
        "quantity": "10-16 cobs (approx. 2 kg shelled)",
        "rate": "150/kg",
        "budget": 300,
        "units": 2,
        "unit": "kg shelled",
        "provided": false
      },
      {
        "id": "D3",
        "name": "Rice (mchele)",
        "quantity": "7 kg",
        "rate": "180/kg",
        "budget": 1260,
        "units": 7,
        "unit": "kg",
        "provided": false
      },
      {
        "id": "D4",
        "name": "Ajab all-purpose flour (unga wa ngano)",
        "quantity": "2 packets of 2 kg each (4 kg)",
        "rate": "180/pack",
        "budget": 360,
        "units": 2,
        "unit": "2 kg packet",
        "provided": false
      }
    ]
  },
  {
    "id": "E",
    "name": "Cooking oil, spices and seasonings",
    "items": [
      {
        "id": "E1",
        "name": "Avena vegetable cooking oil (mafuta ya kupikia)",
        "quantity": "1 jerrican of 5 L",
        "rate": "1,500",
        "budget": 1500,
        "units": 1,
        "unit": "5 L jerrican",
        "provided": false
      },
      {
        "id": "E2",
        "name": "Kensalt table salt (chumvi)",
        "quantity": "2 packets of 500 g each (1 kg)",
        "rate": "50",
        "budget": 50,
        "units": 2,
        "unit": "500 g packet",
        "provided": false
      },
      {
        "id": "E3",
        "name": "Peptang & Clovers tomato paste",
        "quantity": "3 Peptang and 1 Clovers sachet, 70 g each (280 g total)",
        "rate": "80/pack",
        "budget": 320,
        "units": 4,
        "unit": "70 g sachet",
        "provided": false
      },
      {
        "id": "E4",
        "name": "Tropical Heat black pepper (pilipili manga)",
        "quantity": "1 packet of 100 g",
        "rate": "340",
        "budget": 340,
        "units": 1,
        "unit": "100 g packet",
        "provided": false
      },
      {
        "id": "E5",
        "name": "Royco pilau masala",
        "quantity": "1 packet of 100 g",
        "rate": "150",
        "budget": 150,
        "units": 1,
        "unit": "100 g packet",
        "provided": false
      }
    ]
  },
  {
    "id": "F",
    "name": "Tea and beverages",
    "items": [
      {
        "id": "F1",
        "name": "Carrefour UHT milk (maziwa)",
        "quantity": "12 packets of 500 ml each (6 L)",
        "rate": "720/carton",
        "budget": 720,
        "units": 12,
        "unit": "500 ml packet",
        "provided": false
      },
      {
        "id": "F2",
        "name": "Fahari ya Kenya loose tea (majani)",
        "quantity": "1 packet of 250 g loose tea",
        "rate": "120",
        "budget": 120,
        "units": 1,
        "unit": "250 g packet",
        "provided": false
      },
      {
        "id": "F3",
        "name": "Mumias white sugar (sukari)",
        "quantity": "2 packets of 1 kg each (2 kg)",
        "rate": "320",
        "budget": 320,
        "units": 2,
        "unit": "1 kg packet",
        "provided": false
      },
      {
        "id": "F4",
        "name": "Assorted sodas",
        "quantity": "3 crates of 24 bottles (300 ml each; 72 bottles)",
        "rate": "900/crate",
        "budget": 2700,
        "units": 3,
        "unit": "24-bottle crate",
        "provided": false
      },
      {
        "id": "F5",
        "name": "Mineral water (maji ya kunywa)",
        "quantity": "5 cartons of 12 bottles (500 ml each; 60 bottles)",
        "rate": "360/carton",
        "budget": 1800,
        "units": 5,
        "unit": "12-bottle carton",
        "provided": false
      }
    ]
  },
  {
    "id": "G",
    "name": "Kitchen and serving consumables",
    "items": [
      {
        "id": "G1",
        "name": "Tena Cocktail serviettes",
        "quantity": "4 packets of 100 serviettes each (400 sheets)",
        "rate": "105/pack",
        "budget": 210,
        "units": 4,
        "unit": "100-sheet packet",
        "provided": false
      },
      {
        "id": "G2",
        "name": "Carrefour aluminium foil",
        "quantity": "1 roll (30 cm × 30 m)",
        "rate": "800",
        "budget": 800,
        "units": 1,
        "unit": "roll",
        "provided": false
      },
      {
        "id": "G3",
        "name": "Carrefour cling film",
        "quantity": "1 roll (45 cm × 30 m)",
        "rate": "320",
        "budget": 320,
        "units": 1,
        "unit": "roll",
        "provided": false
      },
      {
        "id": "G5",
        "name": "Jinice clear cups (300 ml)",
        "quantity": "4 packets of 300 ml clear cups (25 cups per packet)",
        "rate": "Original allowance for both sizes",
        "budget": 740,
        "units": 4,
        "unit": "25-cup packet",
        "provided": false
      }
    ]
  },
  {
    "id": "H",
    "name": "Additional cooking ingredients",
    "items": [
      {
        "id": "H1",
        "name": "Chain Kwo dark soy sauce",
        "quantity": "1 bottle of 592 ml",
        "rate": "430",
        "budget": 430,
        "units": 1,
        "unit": "592 ml bottle",
        "provided": false
      },
      {
        "id": "H2",
        "name": "Clovers bicarbonate of soda (baking soda)",
        "quantity": "1 packet of 100 g",
        "rate": "60",
        "budget": 60,
        "units": 1,
        "unit": "100 g packet",
        "provided": false
      },
      {
        "id": "H3",
        "name": "Celery and parsley",
        "quantity": "1 bunch each",
        "rate": "100/bunch",
        "budget": 200,
        "units": 2,
        "unit": "bunch",
        "provided": false
      }
    ]
  }
];

const KENOL_RECEIPT = {
  "D4": [
    350,
    "2 packets @ KSh 175 each"
  ],
  "E1": [
    1199,
    "1 jerrican @ KSh 1,199"
  ],
  "E2": [
    50,
    "2 packets @ KSh 25 each"
  ],
  "E3": [
    238,
    "3 Peptang @ KSh 65 + 1 Clovers @ KSh 43"
  ],
  "E4": [
    390,
    "1 packet @ KSh 390"
  ],
  "E5": [
    262,
    "1 packet @ KSh 262"
  ],
  "F1": [
    840,
    "12 packets @ KSh 70 each"
  ],
  "F2": [
    120,
    "1 packet @ KSh 120"
  ],
  "F3": [
    316,
    "2 packets @ KSh 158 each"
  ],
  "G1": [
    340,
    "5 packets less 1 returned · 4 @ KSh 85"
  ],
  "G2": [
    819,
    "1 roll @ KSh 819"
  ],
  "G3": [
    273,
    "1 roll @ KSh 273"
  ],
  "G5": [
    500,
    "4 packets @ KSh 125 each"
  ],
  "H1": [
    390,
    "1 bottle @ KSh 390"
  ],
  "H2": [
    45,
    "1 packet @ KSh 45"
  ]
};
