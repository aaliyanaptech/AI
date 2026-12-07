export interface NicheGroup {
  group: string;
  items: string[];
}

export const TOP_NICHE_GROUPS: NicheGroup[] = [
  {
    group: "ERP, Wholesale, Logistics & Industrial (High-Ticket)",
    items: [
      "Lumber & Building Supply",
      "Wholesale Distributor",
      "Metal Fabrication & CNC",
      "Commercial Printing & Packaging",
      "Custom Embroidery & Workwear",
      "Freight & Trucking Logistics",
      "Warehouse & 3PL Logistics",
      "Custom Millwork & Cabinetry",
      "Industrial Equipment Rental",
      "Auto Parts Wholesaler",
      "Food & Beverage Distributor",
      "Manufacturing Plant",
    ],
  },
  {
    group: "Medical, Dental & Wellness",
    items: [
      "Dental Clinic",
      "Orthodontist",
      "Cosmetic Dentist",
      "Med Spa",
      "Chiropractor",
      "Dermatology Clinic",
      "Plastic Surgery Clinic",
      "Physical Therapy Clinic",
      "Optometrist",
      "Veterinary Clinic",
      "Urgent Care Clinic",
      "Mental Health Therapist",
      "Fertility Clinic",
      "Hearing Aid Clinic",
    ],
  },
  {
    group: "Home Services & Contractors",
    items: [
      "Roofing Contractor",
      "HVAC Services",
      "Plumbing & Heating",
      "Electrical Contractor",
      "Solar Installation",
      "Kitchen & Bath Remodeling",
      "General Contractor",
      "Landscaping Company",
      "Tree Service",
      "Pest Control",
      "Pool Builder & Service",
      "Painting Contractor",
      "Flooring Contractor",
      "Garage Door Repair",
      "Window & Door Replacement",
      "Pressure Washing",
      "House Cleaning Service",
      "Moving Company",
      "Junk Removal",
      "Fencing Contractor",
    ],
  },
  {
    group: "Legal, Finance & Real Estate",
    items: [
      "Boutique Law Firm",
      "Personal Injury Lawyer",
      "Family Law Attorney",
      "Immigration Lawyer",
      "Criminal Defense Attorney",
      "Real Estate Agency",
      "Property Management",
      "Mortgage Broker",
      "CPA & Accounting Firm",
      "Financial Advisor",
      "Insurance Agency",
    ],
  },
  {
    group: "Beauty, Fitness & Lifestyle",
    items: [
      "Hair Salon",
      "Barbershop",
      "Nail Salon",
      "Massage Spa",
      "Fitness Studio",
      "Pilates Studio",
      "Yoga Studio",
      "Martial Arts Academy",
      "CrossFit Gym",
      "Pet Grooming",
    ],
  },
  {
    group: "Automotive & Local Shops",
    items: [
      "Auto Detailing",
      "Auto Repair Shop",
      "Auto Body Shop",
      "Tire Shop",
      "Towing Service",
      "Car Dealership",
    ],
  },
  {
    group: "Food, Events & Hospitality",
    items: [
      "Specialty Coffee Shop",
      "Artisan Bakery",
      "Fine Dining Restaurant",
      "Catering Company",
      "Wedding Photographer",
      "Event Planner",
      "Florist",
      "Boutique Hotel",
    ],
  },
  {
    group: "B2B, Tech & Education",
    items: [
      "Digital Marketing Agency",
      "IT Managed Services",
      "Architecture Firm",
      "Interior Designer",
      "Private School & Tutoring",
      "Daycare & Preschool",
      "Photography Studio",
      "Printing & Signage Shop",
      "Embroidery & Custom Apparel",
    ],
  },
];

export const ALL_TOP_NICHES: string[] = TOP_NICHE_GROUPS.flatMap((g) => g.items);

export interface UsStateCities {
  code: string;
  name: string;
  cities: string[];
}

export const US_STATES_AND_CITIES: UsStateCities[] = [
  {
    code: "AL",
    name: "Alabama",
    cities: [
      "Birmingham", "Huntsville", "Montgomery", "Mobile", "Tuscaloosa",
      "Hoover", "Auburn", "Dothan", "Decatur", "Madison", "Florence", "Gadsden",
    ],
  },
  {
    code: "AK",
    name: "Alaska",
    cities: [
      "Anchorage", "Fairbanks", "Juneau", "Wasilla", "Sitka", "Ketchikan", "Kenai", "Palmer",
    ],
  },
  {
    code: "AZ",
    name: "Arizona",
    cities: [
      "Phoenix", "Tucson", "Mesa", "Chandler", "Scottsdale", "Gilbert",
      "Glendale", "Tempe", "Peoria", "Surprise", "Flagstaff", "Yuma", "Goodyear", "Sedona",
    ],
  },
  {
    code: "AR",
    name: "Arkansas",
    cities: [
      "Little Rock", "Fayetteville", "Fort Smith", "Springdale", "Jonesboro",
      "Rogers", "Conway", "North Little Rock", "Bentonville", "Hot Springs",
    ],
  },
  {
    code: "CA",
    name: "California",
    cities: [
      "Los Angeles", "San Diego", "San Jose", "San Francisco", "Fresno", "Sacramento",
      "Long Beach", "Oakland", "Bakersfield", "Anaheim", "Santa Ana", "Riverside",
      "Irvine", "Santa Monica", "Beverly Hills", "Pasadena", "Santa Barbara", "Huntington Beach",
      "Glendale", "Fremont", "Modesto", "Stockton", "San Bernardino", "Palo Alto", "Newport Beach",
    ],
  },
  {
    code: "CO",
    name: "Colorado",
    cities: [
      "Denver", "Colorado Springs", "Aurora", "Fort Collins", "Lakewood", "Boulder",
      "Thornton", "Arvada", "Westminster", "Pueblo", "Centennial", "Greeley", "Longmont", "Littleton",
    ],
  },
  {
    code: "CT",
    name: "Connecticut",
    cities: [
      "Bridgeport", "Stamford", "New Haven", "Hartford", "Waterbury",
      "Norwalk", "Danbury", "New Britain", "Greenwich", "West Hartford", "Fairfield",
    ],
  },
  {
    code: "DE",
    name: "Delaware",
    cities: [
      "Wilmington", "Dover", "Newark", "Middletown", "Smyrna", "Milford", "Rehoboth Beach",
    ],
  },
  {
    code: "DC",
    name: "District of Columbia",
    cities: ["Washington"],
  },
  {
    code: "FL",
    name: "Florida",
    cities: [
      "Miami", "Orlando", "Tampa", "Jacksonville", "Fort Lauderdale", "St. Petersburg",
      "Boca Raton", "Sarasota", "Naples", "West Palm Beach", "Tallahassee", "Gainesville",
      "Clearwater", "Coral Gables", "Cape Coral", "Fort Myers", "Pensacola", "Lakeland",
      "Hollywood", "Hialeah", "Pembroke Pines", "Palm Bay", "Melbourne", "Delray Beach",
    ],
  },
  {
    code: "GA",
    name: "Georgia",
    cities: [
      "Atlanta", "Augusta", "Columbus", "Macon", "Savannah", "Athens",
      "Sandy Springs", "Roswell", "Johns Creek", "Alpharetta", "Marietta", "Valdosta", "Smyrna",
    ],
  },
  {
    code: "HI",
    name: "Hawaii",
    cities: [
      "Honolulu", "Pearl City", "Hilo", "Kailua", "Waipahu", "Kahului", "Kapolei", "Kihei",
    ],
  },
  {
    code: "ID",
    name: "Idaho",
    cities: [
      "Boise", "Meridian", "Nampa", "Idaho Falls", "Caldwell", "Pocatello",
      "Coeur d'Alene", "Twin Falls", "Lewiston", "Rexburg",
    ],
  },
  {
    code: "IL",
    name: "Illinois",
    cities: [
      "Chicago", "Aurora", "Naperville", "Joliet", "Rockford", "Springfield",
      "Elgin", "Peoria", "Champaign", "Evanston", "Schaumburg", "Oak Brook", "Skokie", "Bloomington",
    ],
  },
  {
    code: "IN",
    name: "Indiana",
    cities: [
      "Indianapolis", "Fort Wayne", "Evansville", "South Bend", "Carmel",
      "Fishers", "Bloomington", "Hammond", "Lafayette", "Noblesville", "Greenwood", "Muncie",
    ],
  },
  {
    code: "IA",
    name: "Iowa",
    cities: [
      "Des Moines", "Cedar Rapids", "Davenport", "Sioux City", "Iowa City",
      "Waterloo", "Ames", "West Des Moines", "Ankeny", "Dubuque",
    ],
  },
  {
    code: "KS",
    name: "Kansas",
    cities: [
      "Wichita", "Overland Park", "Kansas City", "Olathe", "Topeka",
      "Lawrence", "Shawnee", "Manhattan", "Lenexa", "Salina",
    ],
  },
  {
    code: "KY",
    name: "Kentucky",
    cities: [
      "Louisville", "Lexington", "Bowling Green", "Owensboro", "Covington",
      "Richmond", "Georgetown", "Florence", "Elizabethtown", "Frankfort",
    ],
  },
  {
    code: "LA",
    name: "Louisiana",
    cities: [
      "New Orleans", "Baton Rouge", "Shreveport", "Lafayette", "Lake Charles",
      "Metairie", "Kenner", "Bossier City", "Monroe", "Alexandria", "Slidell",
    ],
  },
  {
    code: "ME",
    name: "Maine",
    cities: [
      "Portland", "Lewiston", "Bangor", "South Portland", "Auburn", "Biddeford", "Augusta", "Saco",
    ],
  },
  {
    code: "MD",
    name: "Maryland",
    cities: [
      "Baltimore", "Columbia", "Germantown", "Silver Spring", "Frederick",
      "Rockville", "Bethesda", "Gaithersburg", "Annapolis", "Towson", "Bowie", "Hagerstown",
    ],
  },
  {
    code: "MA",
    name: "Massachusetts",
    cities: [
      "Boston", "Worcester", "Springfield", "Cambridge", "Lowell", "Brockton",
      "Quincy", "Lynn", "New Bedford", "Newton", "Somerville", "Framingham", "Waltham", "Brookline",
    ],
  },
  {
    code: "MI",
    name: "Michigan",
    cities: [
      "Detroit", "Grand Rapids", "Warren", "Sterling Heights", "Ann Arbor",
      "Lansing", "Dearborn", "Livonia", "Troy", "Farmington Hills", "Kalamazoo", "Royal Oak", "Flint",
    ],
  },
  {
    code: "MN",
    name: "Minnesota",
    cities: [
      "Minneapolis", "Saint Paul", "Rochester", "Duluth", "Bloomington",
      "Brooklyn Park", "Plymouth", "Woodbury", "Maple Grove", "St. Cloud", "Eagan", "Edina",
    ],
  },
  {
    code: "MS",
    name: "Mississippi",
    cities: [
      "Jackson", "Gulfport", "Southaven", "Hattiesburg", "Biloxi",
      "Olive Branch", "Tupelo", "Meridian", "Madison", "Oxford",
    ],
  },
  {
    code: "MO",
    name: "Missouri",
    cities: [
      "Kansas City", "St. Louis", "Springfield", "Columbia", "Independence",
      "Lee's Summit", "O'Fallon", "St. Joseph", "St. Charles", "Blue Springs", "Chesterfield",
    ],
  },
  {
    code: "MT",
    name: "Montana",
    cities: [
      "Billings", "Missoula", "Great Falls", "Bozeman", "Butte", "Helena", "Kalispell", "Whitefish",
    ],
  },
  {
    code: "NE",
    name: "Nebraska",
    cities: [
      "Omaha", "Lincoln", "Bellevue", "Grand Island", "Kearney", "Fremont", "Hastings", "Norfolk",
    ],
  },
  {
    code: "NV",
    name: "Nevada",
    cities: [
      "Las Vegas", "Henderson", "Reno", "North Las Vegas", "Sparks",
      "Carson City", "Summerlin", "Elko", "Mesquite",
    ],
  },
  {
    code: "NH",
    name: "New Hampshire",
    cities: [
      "Manchester", "Nashua", "Concord", "Derry", "Dover", "Rochester", "Salem", "Portsmouth",
    ],
  },
  {
    code: "NJ",
    name: "New Jersey",
    cities: [
      "Newark", "Jersey City", "Paterson", "Elizabeth", "Edison", "Woodbridge",
      "Lakewood", "Toms River", "Clifton", "Trenton", "Hoboken", "Princeton", "Cherry Hill", "Paramus",
    ],
  },
  {
    code: "NM",
    name: "New Mexico",
    cities: [
      "Albuquerque", "Las Cruces", "Rio Rancho", "Santa Fe", "Roswell",
      "Farmington", "Clovis", "Hobbs", "Alamogordo",
    ],
  },
  {
    code: "NY",
    name: "New York",
    cities: [
      "New York", "Brooklyn", "Manhattan", "Queens", "Buffalo", "Rochester",
      "Yonkers", "Syracuse", "Albany", "New Rochelle", "White Plains", "Saratoga Springs",
      "Ithaca", "Poughkeepsie", "Staten Island", "Bronx", "Long Island",
    ],
  },
  {
    code: "NC",
    name: "North Carolina",
    cities: [
      "Charlotte", "Raleigh", "Greensboro", "Durham", "Winston-Salem", "Fayetteville",
      "Cary", "Wilmington", "High Point", "Asheville", "Concord", "Gastonia", "Chapel Hill", "Apex",
    ],
  },
  {
    code: "ND",
    name: "North Dakota",
    cities: [
      "Fargo", "Bismarck", "Grand Forks", "Minot", "West Fargo", "Williston", "Dickinson",
    ],
  },
  {
    code: "OH",
    name: "Ohio",
    cities: [
      "Columbus", "Cleveland", "Cincinnati", "Toledo", "Akron", "Dayton",
      "Parma", "Canton", "Youngstown", "Dublin", "Westerville", "Mason", "Westlake",
    ],
  },
  {
    code: "OK",
    name: "Oklahoma",
    cities: [
      "Oklahoma City", "Tulsa", "Norman", "Broken Arrow", "Edmond",
      "Lawton", "Moore", "Midwest City", "Stillwater", "Enid",
    ],
  },
  {
    code: "OR",
    name: "Oregon",
    cities: [
      "Portland", "Salem", "Eugene", "Gresham", "Hillsboro", "Beaverton",
      "Bend", "Medford", "Springfield", "Corvallis", "Lake Oswego", "Tigard",
    ],
  },
  {
    code: "PA",
    name: "Pennsylvania",
    cities: [
      "Philadelphia", "Pittsburgh", "Allentown", "Reading", "Erie", "Scranton",
      "Bethlehem", "Lancaster", "Harrisburg", "York", "King of Prussia", "State College", "Bryn Mawr",
    ],
  },
  {
    code: "RI",
    name: "Rhode Island",
    cities: [
      "Providence", "Warwick", "Cranston", "Pawtucket", "East Providence", "Newport", "Woonsocket",
    ],
  },
  {
    code: "SC",
    name: "South Carolina",
    cities: [
      "Charleston", "Columbia", "North Charleston", "Mount Pleasant", "Rock Hill",
      "Greenville", "Summerville", "Myrtle Beach", "Spartanburg", "Hilton Head Island", "Bluffton",
    ],
  },
  {
    code: "SD",
    name: "South Dakota",
    cities: [
      "Sioux Falls", "Rapid City", "Aberdeen", "Brookings", "Watertown", "Mitchell", "Pierre",
    ],
  },
  {
    code: "TN",
    name: "Tennessee",
    cities: [
      "Nashville", "Memphis", "Knoxville", "Chattanooga", "Clarksville",
      "Murfreesboro", "Franklin", "Hendersonville", "Brentwood", "Johnson City", "Jackson",
    ],
  },
  {
    code: "TX",
    name: "Texas",
    cities: [
      "Austin", "Houston", "Dallas", "San Antonio", "Fort Worth", "El Paso",
      "Arlington", "Plano", "Frisco", "Irving", "McKinney", "Round Rock",
      "Corpus Christi", "Lubbock", "Garland", "Laredo", "Amarillo", "Katy",
      "Sugar Land", "The Woodlands", "Richardson", "Waco", "Denton", "Midland", "Tyler",
    ],
  },
  {
    code: "UT",
    name: "Utah",
    cities: [
      "Salt Lake City", "West Valley City", "Provo", "West Jordan", "Orem",
      "Sandy", "Ogden", "St. George", "Layton", "Lehi", "Draper", "Park City",
    ],
  },
  {
    code: "VT",
    name: "Vermont",
    cities: [
      "Burlington", "South Burlington", "Rutland", "Essex Junction", "Bennington", "Montpelier", "Brattleboro",
    ],
  },
  {
    code: "VA",
    name: "Virginia",
    cities: [
      "Virginia Beach", "Norfolk", "Chesapeake", "Richmond", "Arlington", "Alexandria",
      "Newport News", "Roanoke", "Fairfax", "Reston", "Tysons", "Charlottesville", "Lynchburg", "Ashburn",
    ],
  },
  {
    code: "WA",
    name: "Washington",
    cities: [
      "Seattle", "Spokane", "Tacoma", "Vancouver", "Bellevue", "Kent",
      "Everett", "Renton", "Kirkland", "Redmond", "Bellingham", "Olympia", "Bothell", "Issaquah",
    ],
  },
  {
    code: "WV",
    name: "West Virginia",
    cities: [
      "Charleston", "Huntington", "Morgantown", "Parkersburg", "Wheeling", "Martinsburg", "Beckley",
    ],
  },
  {
    code: "WI",
    name: "Wisconsin",
    cities: [
      "Milwaukee", "Madison", "Green Bay", "Kenosha", "Racine",
      "Appleton", "Waukesha", "Eau Claire", "Oshkosh", "Janesville", "Brookfield",
    ],
  },
  {
    code: "WY",
    name: "Wyoming",
    cities: [
      "Cheyenne", "Casper", "Laramie", "Gillette", "Rock Springs", "Sheridan", "Jackson",
    ],
  },
];

export function findStateByCode(code: string): UsStateCities | undefined {
  const upper = code.trim().toUpperCase();
  return US_STATES_AND_CITIES.find((s) => s.code === upper);
}

export const CA_PROVINCES_AND_CITIES: UsStateCities[] = [
  {
    code: "ON",
    name: "Ontario",
    cities: [
      "Toronto", "Ottawa", "Mississauga", "Brampton", "Hamilton",
      "London", "Markham", "Vaughan", "Kitchener", "Windsor", "Oakville", "Burlington",
    ],
  },
  {
    code: "BC",
    name: "British Columbia",
    cities: [
      "Vancouver", "Surrey", "Burnaby", "Richmond", "Victoria",
      "Kelowna", "Abbotsford", "Coquitlam", "Langley", "North Vancouver",
    ],
  },
  {
    code: "AB",
    name: "Alberta",
    cities: ["Calgary", "Edmonton", "Red Deer", "Lethbridge", "St. Albert", "Airdrie", "Medicine Hat"],
  },
  {
    code: "QC",
    name: "Quebec",
    cities: ["Montreal", "Quebec City", "Laval", "Gatineau", "Longueuil", "Sherbrooke"],
  },
  {
    code: "MB",
    name: "Manitoba",
    cities: ["Winnipeg", "Brandon", "Steinbach"],
  },
  {
    code: "NS",
    name: "Nova Scotia",
    cities: ["Halifax", "Dartmouth", "Sydney", "Truro"],
  },
  {
    code: "SK",
    name: "Saskatchewan",
    cities: ["Saskatoon", "Regina", "Prince Albert"],
  },
];

export const UK_REGIONS_AND_CITIES: UsStateCities[] = [
  {
    code: "LDN",
    name: "Greater London",
    cities: ["London", "Croydon", "Stratford", "Canary Wharf", "Wimbledon", "Richmond", "Kensington", "Reading"],
  },
  {
    code: "NW",
    name: "North West England",
    cities: ["Manchester", "Liverpool", "Salford", "Bolton", "Chester", "Preston", "Warrington"],
  },
  {
    code: "WM",
    name: "Midlands",
    cities: ["Birmingham", "Coventry", "Nottingham", "Leicester", "Derby", "Wolverhampton", "Solihull"],
  },
  {
    code: "YK",
    name: "Yorkshire & North East",
    cities: ["Leeds", "Sheffield", "Newcastle upon Tyne", "York", "Bradford", "Hull", "Harrogate"],
  },
  {
    code: "SW",
    name: "South & South West",
    cities: ["Bristol", "Brighton", "Southampton", "Portsmouth", "Bath", "Oxford", "Cambridge", "Milton Keynes"],
  },
  {
    code: "SCT",
    name: "Scotland",
    cities: ["Edinburgh", "Glasgow", "Aberdeen", "Dundee", "Inverness"],
  },
  {
    code: "WLS",
    name: "Wales & Northern Ireland",
    cities: ["Cardiff", "Swansea", "Newport", "Belfast", "Derry"],
  },
];

export const AU_STATES_AND_CITIES: UsStateCities[] = [
  {
    code: "NSW",
    name: "New South Wales",
    cities: ["Sydney", "Parramatta", "Newcastle", "Wollongong", "Central Coast"],
  },
  {
    code: "VIC",
    name: "Victoria",
    cities: ["Melbourne", "Geelong", "Ballarat", "Bendigo"],
  },
  {
    code: "QLD",
    name: "Queensland",
    cities: ["Brisbane", "Gold Coast", "Sunshine Coast", "Townsville", "Cairns"],
  },
  {
    code: "WA",
    name: "Western Australia",
    cities: ["Perth", "Fremantle", "Joondalup", "Bunbury"],
  },
  {
    code: "SA",
    name: "South Australia & ACT",
    cities: ["Adelaide", "Canberra", "Hobart"],
  },
];

export const UAE_EMIRATES_AND_CITIES: UsStateCities[] = [
  {
    code: "DXB",
    name: "Dubai",
    cities: ["Dubai", "Business Bay", "JLT Dubai", "Al Quoz Dubai", "Dubai Marina"],
  },
  {
    code: "AUH",
    name: "Abu Dhabi",
    cities: ["Abu Dhabi", "Al Ain", "Mussafah"],
  },
  {
    code: "SHJ",
    name: "Sharjah & Northern Emirates",
    cities: ["Sharjah", "Ajman", "Ras Al Khaimah"],
  },
];

export function getRegionsForCountry(countryCode: string): UsStateCities[] {
  const c = countryCode.trim().toLowerCase();
  if (c === "ca") return CA_PROVINCES_AND_CITIES;
  if (c === "gb" || c === "uk") return UK_REGIONS_AND_CITIES;
  if (c === "au") return AU_STATES_AND_CITIES;
  if (c === "ae") return UAE_EMIRATES_AND_CITIES;
  return US_STATES_AND_CITIES;
}

export function findRegionByCode(countryCode: string, regionCode: string): UsStateCities | undefined {
  const regions = getRegionsForCountry(countryCode);
  const upper = regionCode.trim().toUpperCase();
  return regions.find((r) => r.code === upper) ?? regions[0];
}
