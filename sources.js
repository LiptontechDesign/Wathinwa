const PHOTO_SOURCES = {
  "F2": "https://www.tawalasupermarket.co.ke/loose-tea-tea-bags/865-fahari-ya-kenya-tea-250g-1000010000965.html",
  "F1": "https://www.carrefour.ke/mafken/en/full-fat-milk/kinangop-fresh-pouch-milk-500ml/p/55457",
  "D4": "https://www.carrefour.ke/mafken/en/plain-white-flour/ajab-fortified-atta-mark-1-flour2kg/p/156849",
  "E1": "https://www.carrefour.ke/mafken/en/frying-oil/golden-fry-vegetable-oil-5l/p/34103",
  "E2": "https://hypa.africa/kensalt-1kg/?srsltid=AfmBOoq1vbJwdqJ3M_17b894gdijSzQeMgXiIVaxMtGaxImHhBtf4dr8",
  "E3": "https://www.carrefour.ke/mafken/en/tomato-paste/kenylon-tomato-paste-sachets-70g/p/235950",
  "E5": "https://hypa.africa/tropical-heat-pilau-masala-ground-100g/",
  "D1": "https://www.walmart.com/ip/Simba-Njahi-Beans-Kenyan-Black-Beans-2LB/198915119",
  "E4": "https://www.carrefour.ke/mafken/en/spices/trop-heat-black-pepper-ground-100g/p/32041",
  "F3": "https://mybigorder.com/product/kabras-packed-sugar-white-2-kg-loynt",
  "H1": "https://www.carrefour.ke/mafken/en/soya-sauce/aryuva-premium-dark-soy-sauce-625ml/p/157829",
  "H2": "https://zandaux.com/fr/product/top-quality-clovers-bicarbonate-sodamoq-1-cartonwholesalebulkkenya-6008677000155?srsltid=AfmBOoqgaKsI1fmRR7qmd_fUJkRGu9SGquZnU0kxrcUWy19RpNTnx49F",
  "G1": "https://www.carrefour.ke/mafken/en/napkins/fay-servt-1ply-100shts-white/p/45784",
  "G2": "https://www.carrefour.ke/mafken/en/aluminum-foil/hanan-aluminum-foil-30cmx30m/p/42972",
  "G3": "https://www.ushop.co.ke/collections/kim-fay",
  "F4": "https://mamamikes.co.ke/ruracio/430-two-crates-of-soda.html",
  "F5": "https://dialacoke.com/keringetstillwater-dacbun7a?srsltid=AfmBOopJ3Hxeyq7-cDxhfbkUG2AocXN89pcybwzR5qRUA9BepH-5haH6",
  "B8": "https://greenspoon.co.ke/product/mlango-farm-organic-pumpkin-leaves-bunch/?srsltid=AfmBOorxmfUy9tmBb8szZOumhCXzNYcYM2gelz7MCOKmGDnVKb3iGbFU",
  "B7": "https://artcaffemarket.co.ke/products/jidan-sukuma-wiki-380g",
  "A1": "https://www.carrefour.ke/mafken/en/local-beef/fresh-boran-beef-sirloin-fp/p/29726",
  "A2": "https://www.gettyimages.com/",
  "B1": "https://cartsen.com/index.php?page=product&product_id=782&srsltid=AfmBOoqRGjBkFWAoNGpz_HlUxUGwvy2LwV6jwNbGMqsFE18rE2XNh1Gs",
  "B2": "https://www.tuko.co.ke/facts-lifehacks/guides/517368-successful-onion-farmers-kenya-inspire-farming-journey/",
  "B3": "https://www.gettyimages.com/",
  "B4": "https://janifresh.ke/",
  "B5": "https://www.carrefour.ke/mafken/en/organic-fruits/baby-courgette-200g/p/97376",
  "B6": "https://www.jojemieastafrica.co.ke/",
  "B9": "https://zucchini.co.ke/collections/vegetables",
  "B10": "https://www.carrefour.ke/mafken/en/c/FKEN1660514",
  "B11": "https://www.carrefour.ke/mafken/en/garlic-ginger/ginger-loose/p/1544",
  "B12": "https://www.gettyimages.com/",
  "B13": "https://www.freshtropical.it/en/chilli-verde-5kg-kenya",
  "C1": "https://www.tuko.co.ke/facts-lifehacks/guides/523748-sukari-f1-yield-acre-how-profitable-watermelon-variety/",
  "C2": "https://zucchini.co.ke/collections/fruits",
  "D2": "https://www.carrefour.ke/mafken/en/corn/maize-white-pkg/p/48731",
  "D3": "https://www.carrefour.ke/mafken/en/other-pulses/eva-sindano-rice/p/146287",
  "G4": "https://www.packware.com.au/products/clear-plastic-cups-disposable-drinking-cups-200ml",
  "G5": "https://www.kilimall.co.ke/listing/1001861749-Techpak-25Pack-300ml-Clear-Disposable-Plastic-Glasses",
  "H3": "https://www.gettyimages.com/"
};

// Carrefour Kenya catalogue references. Quantities and purchase state use the main item IDs.
Object.assign(PHOTO_SOURCES,{
  "E5": "https://www.carrefour.ke/mafken/en/masala-and-mix/trop-heat-pilau-masala-ground-100g/p/32147",
  "G3": "https://www.carrefour.ke/mafken/en/cling-film/fay-cling-film-30cmx30m-gp/p/19450",
  "G4": "https://www.carrefour.ke/mafken/en/plastic-cups/jinice-cup-d72mm-200ml-blue-25s/p/140702",
  "G5": "https://www.carrefour.ke/mafken/en/plastic-cups/jinice-cup-d82mm-300ml-clear-25s/p/140709",
  "D4": "https://www.carrefour.ke/mafken/en/plain-white-flour/ajab-all-purpose-flour-2kg/p/120048",
  "E2": "https://www.carrefour.ke/mafken/en/salt/kensalt-1kg/p/37492",
  "F2": "https://www.carrefour.ke/mafken/en/black-loose/fahari-ya-kenya-loose-tea-250g/p/22903",
  "F3": "https://www.carrefour.ke/mafken/en/white-sugar/kabras-sugar-2-kg/p/42724",
  "F5": "https://www.carrefour.ke/mafken/en/still-water/highlands-drinking-water-500ml/p/267",
  "H2": "https://www.carrefour.ke/mafken/en/baking-soda-yeast/clovers-bi-carbonate-jar-100g/p/36976",
  "G2": "https://www.carrefour.ke/mafken/en/c/NFKEN3040102"
});
const CATALOG_PHOTOS={
  "G4": "https://cdn.mafrservices.com/sys-master-root/h6f/hc3/31009010745374/140702_main.jpg?im=Resize%3D376",
  "G5": "https://cdn.mafrservices.com/sys-master-root/h54/h57/31009009664030/140709_main.jpg?im=Resize%3D376"
};
const KENOL={
  D4:"Ajab All Purpose", E1:"Avena", E2:"Kensalt", E3:"Peptang / Clovers",
  E4:"Tropical Heat", E5:"Royco", H1:"Chain Kwo", H2:"Clovers",
  F1:"Carrefour UHT", F2:"Fahari ya Kenya", F3:"Mumias", F5:"Highlands",
  G1:"Tena Cocktail", G2:"Carrefour", G3:"Carrefour", G5:"Jinice · Clear"
};

// References for the brands confirmed on the 31 December receipt.
Object.assign(PHOTO_SOURCES,{
  "E1": "https://www.carrefour.ke/mafken/en/frying-oil/avena-veg-oil-5l/p/40155",
  "E2": "https://www.carrefour.ke/food-cupboard/cooking-ingredients/herbs-spices-seasoning/salt/kensalt-500g/p/37491",
  "E5": "https://www.carrefour.ke/mafken/en/spices/royco-pilau-masala-spice-100g/p/210961",
  "F1": "https://www.carrefour.ke/mafken/en/uht-milk-full-fat/carrefour-uht-whole-milk-500ml/p/247170",
  "G3": "https://www.carrefour.ke/mafken/en/cling-film/crf-cling-film-45cmx30m/p/239125",
  "H1": "https://www.carrefour.ke/mafken/en/soya-sauce/chain-kwo-dark-soy-sauce-592ml/p/10967",
  "H2": "https://www.carrefour.ke/mafken/en/baking-soda-yeast/clovers-bi-carbonate-pkt-100g/p/36975"
});
const RECEIPT_REFERENCE_ONLY=new Set(["E3","F3","G1"]);
