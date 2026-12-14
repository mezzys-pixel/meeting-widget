// ============================================================
// The city list. It lives in its own file so you can add cities
// without touching the rest of the code.
//
// Each line is: [city name, time zone name, country]
// The country is only used to help you search.
// ============================================================

const CITIES = [
  // Not a city: the world's reference clock, for teams that schedule in UTC
  ["UTC", "UTC", "Universal time"],

  // Philippines (all use Manila time)
  ["Manila", "Asia/Manila", "Philippines"],
  ["Quezon City", "Asia/Manila", "Philippines"],
  ["Cebu", "Asia/Manila", "Philippines"],
  ["Davao", "Asia/Manila", "Philippines"],
  ["Iloilo", "Asia/Manila", "Philippines"],
  ["Baguio", "Asia/Manila", "Philippines"],
  ["Cagayan de Oro", "Asia/Manila", "Philippines"],

  // East and Southeast Asia
  ["Tokyo", "Asia/Tokyo", "Japan"],
  ["Osaka", "Asia/Tokyo", "Japan"],
  ["Seoul", "Asia/Seoul", "South Korea"],
  ["Busan", "Asia/Seoul", "South Korea"],
  ["Beijing", "Asia/Shanghai", "China"],
  ["Shanghai", "Asia/Shanghai", "China"],
  ["Shenzhen", "Asia/Shanghai", "China"],
  ["Guangzhou", "Asia/Shanghai", "China"],
  ["Hong Kong", "Asia/Hong_Kong", "Hong Kong"],
  ["Taipei", "Asia/Taipei", "Taiwan"],
  ["Singapore", "Asia/Singapore", "Singapore"],
  ["Kuala Lumpur", "Asia/Kuala_Lumpur", "Malaysia"],
  ["Jakarta", "Asia/Jakarta", "Indonesia"],
  ["Bali", "Asia/Makassar", "Indonesia"],
  ["Bangkok", "Asia/Bangkok", "Thailand"],
  ["Ho Chi Minh City", "Asia/Ho_Chi_Minh", "Vietnam"],
  ["Hanoi", "Asia/Ho_Chi_Minh", "Vietnam"],
  ["Phnom Penh", "Asia/Phnom_Penh", "Cambodia"],
  ["Yangon", "Asia/Rangoon", "Myanmar"],
  ["Ulaanbaatar", "Asia/Ulaanbaatar", "Mongolia"],

  // South and Central Asia
  ["Mumbai", "Asia/Kolkata", "India"],
  ["Delhi", "Asia/Kolkata", "India"],
  ["Bangalore", "Asia/Kolkata", "India"],
  ["Chennai", "Asia/Kolkata", "India"],
  ["Hyderabad", "Asia/Kolkata", "India"],
  ["Kolkata", "Asia/Kolkata", "India"],
  ["Pune", "Asia/Kolkata", "India"],
  ["Colombo", "Asia/Colombo", "Sri Lanka"],
  ["Kathmandu", "Asia/Katmandu", "Nepal"],
  ["Dhaka", "Asia/Dhaka", "Bangladesh"],
  ["Karachi", "Asia/Karachi", "Pakistan"],
  ["Lahore", "Asia/Karachi", "Pakistan"],
  ["Islamabad", "Asia/Karachi", "Pakistan"],
  ["Tashkent", "Asia/Tashkent", "Uzbekistan"],
  ["Almaty", "Asia/Almaty", "Kazakhstan"],

  // Middle East
  ["Dubai", "Asia/Dubai", "United Arab Emirates"],
  ["Abu Dhabi", "Asia/Dubai", "United Arab Emirates"],
  ["Riyadh", "Asia/Riyadh", "Saudi Arabia"],
  ["Jeddah", "Asia/Riyadh", "Saudi Arabia"],
  ["Doha", "Asia/Qatar", "Qatar"],
  ["Kuwait City", "Asia/Kuwait", "Kuwait"],
  ["Muscat", "Asia/Muscat", "Oman"],
  ["Manama", "Asia/Bahrain", "Bahrain"],
  ["Amman", "Asia/Amman", "Jordan"],
  ["Beirut", "Asia/Beirut", "Lebanon"],
  ["Jerusalem", "Asia/Jerusalem", "Israel"],
  ["Tel Aviv", "Asia/Jerusalem", "Israel"],
  ["Baghdad", "Asia/Baghdad", "Iraq"],
  ["Tehran", "Asia/Tehran", "Iran"],

  // Europe
  ["London", "Europe/London", "United Kingdom"],
  ["Manchester", "Europe/London", "United Kingdom"],
  ["Edinburgh", "Europe/London", "United Kingdom"],
  ["Dublin", "Europe/Dublin", "Ireland"],
  ["Lisbon", "Europe/Lisbon", "Portugal"],
  ["Madrid", "Europe/Madrid", "Spain"],
  ["Barcelona", "Europe/Madrid", "Spain"],
  ["Paris", "Europe/Paris", "France"],
  ["Brussels", "Europe/Brussels", "Belgium"],
  ["Amsterdam", "Europe/Amsterdam", "Netherlands"],
  ["Berlin", "Europe/Berlin", "Germany"],
  ["Munich", "Europe/Berlin", "Germany"],
  ["Frankfurt", "Europe/Berlin", "Germany"],
  ["Zurich", "Europe/Zurich", "Switzerland"],
  ["Geneva", "Europe/Zurich", "Switzerland"],
  ["Rome", "Europe/Rome", "Italy"],
  ["Milan", "Europe/Rome", "Italy"],
  ["Vienna", "Europe/Vienna", "Austria"],
  ["Prague", "Europe/Prague", "Czechia"],
  ["Warsaw", "Europe/Warsaw", "Poland"],
  ["Budapest", "Europe/Budapest", "Hungary"],
  ["Copenhagen", "Europe/Copenhagen", "Denmark"],
  ["Oslo", "Europe/Oslo", "Norway"],
  ["Stockholm", "Europe/Stockholm", "Sweden"],
  ["Helsinki", "Europe/Helsinki", "Finland"],
  ["Athens", "Europe/Athens", "Greece"],
  ["Bucharest", "Europe/Bucharest", "Romania"],
  ["Sofia", "Europe/Sofia", "Bulgaria"],
  ["Belgrade", "Europe/Belgrade", "Serbia"],
  ["Kyiv", "Europe/Kiev", "Ukraine"],
  ["Istanbul", "Europe/Istanbul", "Turkey"],
  ["Moscow", "Europe/Moscow", "Russia"],
  ["Reykjavik", "Atlantic/Reykjavik", "Iceland"],

  // Africa
  ["Cairo", "Africa/Cairo", "Egypt"],
  ["Casablanca", "Africa/Casablanca", "Morocco"],
  ["Algiers", "Africa/Algiers", "Algeria"],
  ["Tunis", "Africa/Tunis", "Tunisia"],
  ["Accra", "Africa/Accra", "Ghana"],
  ["Dakar", "Africa/Dakar", "Senegal"],
  ["Lagos", "Africa/Lagos", "Nigeria"],
  ["Abuja", "Africa/Lagos", "Nigeria"],
  ["Kinshasa", "Africa/Kinshasa", "DR Congo"],
  ["Nairobi", "Africa/Nairobi", "Kenya"],
  ["Addis Ababa", "Africa/Addis_Ababa", "Ethiopia"],
  ["Dar es Salaam", "Africa/Dar_es_Salaam", "Tanzania"],
  ["Kampala", "Africa/Kampala", "Uganda"],
  ["Johannesburg", "Africa/Johannesburg", "South Africa"],
  ["Cape Town", "Africa/Johannesburg", "South Africa"],

  // North America
  ["New York", "America/New_York", "United States"],
  ["Boston", "America/New_York", "United States"],
  ["Washington DC", "America/New_York", "United States"],
  ["Philadelphia", "America/New_York", "United States"],
  ["Atlanta", "America/New_York", "United States"],
  ["Miami", "America/New_York", "United States"],
  ["Chicago", "America/Chicago", "United States"],
  ["Dallas", "America/Chicago", "United States"],
  ["Houston", "America/Chicago", "United States"],
  ["Austin", "America/Chicago", "United States"],
  ["Denver", "America/Denver", "United States"],
  ["Salt Lake City", "America/Denver", "United States"],
  ["Phoenix", "America/Phoenix", "United States"],
  ["Los Angeles", "America/Los_Angeles", "United States"],
  ["San Francisco", "America/Los_Angeles", "United States"],
  ["San Diego", "America/Los_Angeles", "United States"],
  ["Seattle", "America/Los_Angeles", "United States"],
  ["Las Vegas", "America/Los_Angeles", "United States"],
  ["Anchorage", "America/Anchorage", "United States"],
  ["Honolulu", "Pacific/Honolulu", "United States"],
  ["Toronto", "America/Toronto", "Canada"],
  ["Montreal", "America/Toronto", "Canada"],
  ["Ottawa", "America/Toronto", "Canada"],
  ["Vancouver", "America/Vancouver", "Canada"],
  ["Calgary", "America/Edmonton", "Canada"],
  ["Winnipeg", "America/Winnipeg", "Canada"],
  ["Halifax", "America/Halifax", "Canada"],
  ["St. John's", "America/St_Johns", "Canada"],
  ["Mexico City", "America/Mexico_City", "Mexico"],

  // Central America, Caribbean, South America
  ["Guatemala City", "America/Guatemala", "Guatemala"],
  ["San Jose", "America/Costa_Rica", "Costa Rica"],
  ["Panama City", "America/Panama", "Panama"],
  ["Havana", "America/Havana", "Cuba"],
  ["San Juan", "America/Puerto_Rico", "Puerto Rico"],
  ["Bogotá", "America/Bogota", "Colombia"],
  ["Lima", "America/Lima", "Peru"],
  ["Quito", "America/Guayaquil", "Ecuador"],
  ["Caracas", "America/Caracas", "Venezuela"],
  ["Santiago", "America/Santiago", "Chile"],
  ["Buenos Aires", "America/Argentina/Buenos_Aires", "Argentina"],
  ["Montevideo", "America/Montevideo", "Uruguay"],
  ["São Paulo", "America/Sao_Paulo", "Brazil"],
  ["Rio de Janeiro", "America/Sao_Paulo", "Brazil"],

  // Australia and the Pacific
  ["Sydney", "Australia/Sydney", "Australia"],
  ["Melbourne", "Australia/Melbourne", "Australia"],
  ["Canberra", "Australia/Sydney", "Australia"],
  ["Brisbane", "Australia/Brisbane", "Australia"],
  ["Adelaide", "Australia/Adelaide", "Australia"],
  ["Darwin", "Australia/Darwin", "Australia"],
  ["Perth", "Australia/Perth", "Australia"],
  ["Auckland", "Pacific/Auckland", "New Zealand"],
  ["Wellington", "Pacific/Auckland", "New Zealand"],
  ["Port Moresby", "Pacific/Port_Moresby", "Papua New Guinea"],
  ["Suva", "Pacific/Fiji", "Fiji"],
  ["Guam", "Pacific/Guam", "Guam"],
];

// "São Paulo" -> "sao paulo", so you can search without typing accents
function plain(text) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Your browser already knows about 400 time zones, each named after a place.
// Add the ones that are not in the list above, so smaller places can be found too.
if (Intl.supportedValuesOf) {
  const zonesListed = new Set(CITIES.map((city) => city[1]));
  const namesListed = new Set(CITIES.map((city) => plain(city[0])));
  // Old spellings of zones that are already listed above under the new one
  const oldSpellings = ["Asia/Calcutta", "Asia/Saigon"];

  for (const zone of Intl.supportedValuesOf("timeZone")) {
    if (zonesListed.has(zone) || oldSpellings.includes(zone)) continue;
    if (zone.startsWith("Antarctica/")) continue;

    const parts = zone.split("/");
    const name = parts[parts.length - 1].replace(/_/g, " ");
    if (namesListed.has(plain(name))) continue;

    namesListed.add(plain(name));
    CITIES.push([name, zone, parts[0]]); // the region stands in for the country
  }
}
