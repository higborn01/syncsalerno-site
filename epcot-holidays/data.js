// EPCOT International Festival of the Holidays 2026 (Nov 27 - Dec 30).
// Menus: WDW News Today full-menu list (Nov 2026), gaps filled from Disney Food Blog.
// Booth list checked against Disney's Holiday Kitchens page. Prices can change in the park.
// t: s = savory, w = sweet, d = drink (no alcohol), a = alcohol. n = new this year.
const AREAS = [
 {area:"World Celebration", booths:[
  {name:"Experimental Prototype Cookies of Tomorrow", where:"CommuniCore Hall", items:[
   ["Prototype Cookie",4.99,"w",1],["Salted Caramel Spaceship Earth Cookie",5.49,"w"],["Ginger-Molasses Cookie",3.79,"w"],
   ["Jelly Doughnut Milkshake",5.79,"w",1],["Hot Cocoa (Joffrey's)",4.19,"d"],["Hot Cocoa with whipped cream vodka",12.25,"a"],
   ["Keel Farms Gingerbread Hard Cider",13.25,"a",1],["Intracoastal Blueberry Shortbread Cookie Blonde Stout",13.25,"a",1]]},
  {name:"Season's Eatings", where:"CommuniCore Plaza", isNew:1, items:[
   ["Reuben Croquettes",6.29,"s"],["Holly Jolly Bánh Mì",6.29,"s",1],["Cranberry-Almond Frangipane Bar",4.99,"w",1],
   ["Keel Farms Pecan Pie Hard Cider","$6.25 / $9.75","a"],["Southern Tier Black Forest Cake Imperial Stout","$6.25 / $9.75","a",1],
   ["Great Lakes Christmas Ale","$6.25 / $9.75","a",1],["Beverage Flight",12.75,"a"]]},
  {name:"Connections Café", where:"CommuniCore", items:[
   ["Wreath Matcha Mochi Doughnut",5.29,"w",1],["Cranberry-Oatmeal Cookie",4.79,"w"]]},
  {name:"Connections Eatery", where:"CommuniCore", items:[
   ["Sausage Pizza",12.99,"s",1],["Mistletoe Margarita",17,"a",1]]},
  {name:"Holiday Hearth Desserts", where:"The Odyssey", items:[
   ["Hot Chocolate Mousse Cup",5.79,"w",1],["Peppermint Bark",9.99,"w",1],["Milk Chocolate Minnie Bows & Mickey Nonpareils",7.29,"w",1],
   ["Apple-Caramel Crumb Cake",5.19,"w"],["Christmas Sugar Cookie",3.79,"w"],["Frozen Caramel Hot Cocoa",5.59,"d"],
   ["Hot Cocoa (Joffrey's)",4.19,"d"],["Hot Cocoa with Peppermint Schnapps",12.50,"a"],
   ["Central 28 No Snowsuit Required S'mores Brown Ale","$6.25 / $9.75","a",1],["Crooked Can Christmas Cookie Ale","$6.25 / $9.75","a",1],
   ["Wicked Weed Jack Frost IPA","$6.25 / $9.75","a"],["Keel Farms Strawberry Snowflake Hard Cider","$6.25 / $9.75","a",1],
   ["Blake's Nocturna Hard Cider","$6.25 / $9.75","a",1],["3 Daughters Jingle Juice Hard Cider","$6.25 / $9.75","a",1],
   ["Beer Flight","price varies","a"],["Hard Cider Flight",13.50,"a"]]}
 ]},
 {area:"World Discovery & World Nature", booths:[
  {name:"Refreshment Station (Coca-Cola)", where:"World Discovery", items:[
   ["Frozen Crafted Soda, Coca-Cola",6.99,"d",1],["Frozen Crafted Soda, Fanta Orange",6.99,"d",1]]},
  {name:"Sunshine Seasons", where:"The Land", items:[
   ["Mickey Caramel-Gingerbread Macaron",4.79,"w",1],["Snickerdoodle Milkshake",10.99,"w",1]]}
 ]},
 {area:"World Showcase (going around from Mexico)", booths:[
  {name:"Chestnuts & Good Cheer", where:"near Disney Traders", items:[
   ["Fire-roasted Chestnuts",6.49,"s"],["Cinnamon-glazed Pecans",5.99,"w"],["Cinnamon-glazed Cashews",5.99,"w"],
   ["Eggnog (non-alcoholic)",4.19,"d"],["Eggnog with liqueur",12.25,"a"],["Ivanhoe Park Toasted Pecan Porter","$6.25 / $9.75","a",1]]},
  {name:"Las Posadas Holiday Kitchen", where:"Mexico", items:[
   ["Taco Nochebuena",8.75,"s",1],["Empanada de Carnitas",8.50,"s",1],["Dulce de Leche-filled Churro",6.75,"w"],
   ["Holiday Cerveza","$7 / $13","a"],["Festive Margarita",13.50,"a",1],["Churro-Horchata Margarita",14,"a",1]]},
  {name:"Norway Cart", where:"Norway", items:[
   ["Salted Chai Bolle",5.49,"w",1]]},
  {name:"Shanghai Holiday Kitchen", where:"China", items:[
   ["Beef Noodle Soup Bowl",9.75,"s"],["BBQ Char Siu Pork Fried Rice",9.50,"s"],["Vegetable Spring Rolls",6.25,"s"],
   ["Taro Bubble Milk Tea",8.75,"d",1],["Crooked Can Oolong Tea White Ale","$6 / $10.75","a"],["Lychee Martini",14.50,"a"],
   ["Peach of Longevity",14.75,"a"],["Phoenix Lantern",14.75,"a"]]},
  {name:"Refreshment Outpost (Coca-Cola)", where:"Outpost", items:[
   ["Spiced Shrimp Stew",7.19,"s"],["DOLE Whip Raspberry",6.29,"w"],["Boyd & Blair Chai Tea Mule",12.50,"a"],
   ["Bold Rock Apple Crumble Hard Cider",13.25,"a",1],["SweetWater Festive Ale Winter Warmer",13.25,"a",1],["Sixpoint Dubai Chocolate Stout",13.25,"a",1]]},
  {name:"Bavaria Holiday Kitchen", where:"Germany", items:[
   ["Pork Schnitzel",6.99,"s"],["Cheese Fondue",8.79,"s"],["Hazelnut Linzer Cookie",3.99,"w"],["Glühwein",9.75,"a"],
   ["Regional Riesling",9,"a"],["Weihenstephaner Kristallweissbier","$6.25 / $9.75","a"],["Possmann Pure Hard Cider","$6.25 / $9.75","a"]]},
  {name:"Sommerfest", where:"Germany", items:[
   ["Christmas Market Bratwurst",14.99,"s",1]]},
  {name:"Tuscany Holiday Kitchen", where:"Italy", items:[
   ["Carbonara",8.75,"s",1],["Croquette di Patate",7.50,"s",1],["Biscotto all'Arancia e Pistacchio",5,"w",1],
   ["Lambrusco Cloud",16,"a",1],["Italian White Sangria",14,"a",1],["Blood Orange Margarita",15,"a"],["Prosecco",12,"a"],
   ["Saracco Moscato d'Asti",13,"a",1],["Villa Matilde Greco di Tufo",13,"a",1],["Villa Matilde Aglianico",12,"a",1],["Peroni Pilsner","$6.50 / $12","a"]]},
  {name:"American Holiday Table", where:"The American Adventure", items:[
   ["Carved Roasted Ham",7.29,"s",1],["Slow-roasted Turkey",6.99,"s"],["Chocolate Cookie",3.99,"w"],
   ["Crooked Can Snowball Protocol Stout","$6.25 / $9.75","a",1],["Country Boy Mocha Latte Porter","$6.25 / $9.75","a",1],
   ["3 Daughters Eggnog White Porter","$6.25 / $9.75","a"],["Beer Flight",13.50,"a"]]},
  {name:"Funnel Cake", where:"The American Adventure", items:[
   ["Hot Cocoa Funnel Cake",12.50,"w",1]]},
  {name:"Regal Eagle Smokehouse", where:"The American Adventure", items:[
   ["Chocolate-covered Cherry Shake",6.79,"w",1]]},
  {name:"Block & Hans", where:"The American Adventure", items:[
   ["Frozen Merry Punch",6.29,"d",1],["Frozen Merry Punch, spirited",18,"a",1]]},
  {name:"Shi Wasu Holiday Kitchen", where:"Japan", items:[
   ["Sushi Tree Roll",7.75,"s"],["Miso Ramen",8.50,"s",1],["Toshikoshi Soba",8.50,"s"],["Strawberry-Chocolate Bun",8,"w",1],
   ["Yuzu Refresher",7,"d"],["Japanese Punch",8.25,"a"],["Soba Beer Ale","$5.75 / $9.75","a",1],["Spicy Plum Sake",14.50,"a",1],["Chocolate Nigori Sake",14.50,"a"]]},
  {name:"Tangierine Café: Flavors of the Medina", where:"Morocco", items:[
   ["Chorba",6.79,"s",1],["Spiced Flank Steak Hummus Bowl",7.29,"s"],["Chermoula Chicken Hummus Bowl",6.79,"s"],
   ["Ras el Hanout Cauliflower Bowl",6.49,"s"],["Sparkling Holiday Fig Cocktail",11.75,"a"],
   ["Coronado Vanilla Chai Hard Cider","$6.25 / $9.75","a",1],["Keel Farms Fig & Cranberry Hard Cider","$6.25 / $9.75","a",1],
   ["B. Nektar Spiced Poached Perry","$6.25 / $9.75","a"],["Hard Cider Flight",11.75,"a"]]},
  {name:"L'Chaim! Holiday Kitchen", where:"between Morocco and France", items:[
   ["Brisket Nosh",7.79,"s",1],["Potato Latkes",4.99,"s"],["Smoked Salmon Potato Latke",6.49,"s"],
   ["Mickey Almond Black and White Cookie",4.29,"w"],["Raspberry-Walnut Rugelach",4.29,"w"],
   ["Brooklyn Black Chocolate Stout","$6.25 / $9.75","a"],["Frozen New York Whiskey Sour",12.75,"a"]]},
  {name:"Le Marché de Noël", where:"France", items:[
   ["Poulet Truffe",9.95,"s",1],["Burger de Saumon",9.95,"s",1],["Macaron de Noël aux Épices",9.50,"w"],
   ["Vin Chaud (mulled wine)",9.95,"a"],["Frozen Hot Chocolate Martini",14.75,"a"],["Maison Andel Crémant Brut Rosé",7.50,"a",1]]},
  {name:"UK Beer Cart", where:"United Kingdom", items:[
   ["Christmas Cake Coffee",18,"a",1]]},
  {name:"Yukon Holiday Kitchen", where:"Canada", items:[
   ["Beef Bourguignon",7.99,"s"],["Seared Salmon",7.79,"s"],["Maple Leaf Shortbread Cookie",4.29,"w"],
   ["Frozen Joffrey's Coffee",5.29,"d"],["Frozen Joffrey's Coffee with maple whiskey",14.75,"a"],
   ["81Bay Peanut Butter Banana Porter","$6.25 / $9.75","a"],["Playalinda Maple Cookie Blonde Ale","$6.25 / $9.75","a"],
   ["Collective Arts Chocolate & Orange Stout","$6.25 / $9.75","a",1],["Beer Flight",13.50,"a"]]},
  {name:"La Poutinerie (Air Canada)", where:"near Canada", items:[
   ["English Pub Poutine",11.99,"s",1],["Northern Crimson Slushy",6.29,"d",1],["Northern Crimson Mule",15,"a",1]]}
 ]},
 {area:"Between World Showcase & Imagination", booths:[
  {name:"Holiday Sweets & Treats", where:"near Port of Entry", items:[
   ["Chocolate-Peppermint Soft-serve",6.79,"w",1],["Chocolate-Peppermint Shake",5.29,"w"],["Festive Flight with Hot Cocoa",6.79,"w"],
   ["Hot Cocoa (Joffrey's)",4.19,"d"],["Hot Cocoa with liqueur","$12.25–$15.50","a"],["Chocolate-Peppermint Shake, spirited",12.50,"a"],
   ["Playalinda Eggnog Cheesecake White Stout",13.25,"a"],["Intracoastal Red Velvet Cake Cream Ale",13.25,"a",1]]},
  {name:"Swirled Showcase", where:"walkway to Imagination", items:[
   ["Liquid Nitrogen Eggnog Cheesecake Mousse",5.79,"w",1],["Soft-serve waffle cone",6.29,"w"],["Soda Float",6.79,"w"],
   ["Yuletide Float",12.75,"a"],["Dubai-style Chocolate Liqueur Float",13.50,"a",1]]},
  {name:"Mele Kalikimaka Holiday Kitchen", where:"walkway to Imagination", items:[
   ["Kālua Pork",6.29,"s"],["Lomilomi Salmon",6.79,"s"],["Coffee-Mocha Cookie",3.99,"w"],["Melon Breeze",14.25,"a"],
   ["POG Sparkling Wine",12,"a",1],["Civil Society Sticky Business IPA","$6.25 / $9.75","a",1]]},
  {name:"Diwali Holiday Kitchen", where:"walkway to Imagination", isNew:1, items:[
   ["Pani Puri",5.99,"s",1],["Chicken Biryani",6.49,"s",1],["Mango Mousse Cup",4.99,"w",1],["Thandai Milkshake",5.49,"w",1]]},
  {name:"Nochebuena Cocina", where:"walkway to Imagination", items:[
   ["Rotisserie Lechón",6.79,"s",1],["Plancha-seared Corvina",7.49,"s",1],["Pan de Jamón",6.19,"s"],["Bauducco Chocottone",5.49,"w",1],
   ["Ponche Navideño",4.29,"d"],["3 Daughters 3 Kings Cake Hard Cider","$6.25 / $9.75","a",1]]}
 ]},
 {area:"Joffrey's holiday lattes", booths:[
  {name:"Joffrey's Coffee & Tea", where:"around the park", items:[
   ["Mallow Drop Latte (American Adventure)",7.49,"d",1],["Sugar Sleigh Bells Latte (World Discovery)",7.49,"d",1],
   ["Candy Cane Latte (near Disney Traders)",7.49,"d",1],["Berry Merry Snowball Latte (UK–Canada)",7.49,"d",1]]}
 ]}
];
