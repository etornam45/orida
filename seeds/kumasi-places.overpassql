[out:json][timeout:180];
(
  nwr["name"]["amenity"~"^(marketplace|hospital|clinic|doctors|pharmacy|bank|atm|fuel|restaurant|fast_food|cafe|school|university|college|bus_station|taxi_rank|place_of_worship|police|fire_station|post_office|townhall|courthouse|community_centre|library|cinema|theatre|veterinary|kindergarten)$"](6.55,-1.80,6.83,-1.50);
  nwr["name"]["shop"~"^(supermarket|mall|department_store|clothes|electronics|furniture|hardware|doityourself|convenience|bakery|butcher|greengrocer|shoes|jewelry|mobile_phone|computer|sports|books|toys|gift|variety_store|wholesale|car|motorcycle|bicycle|chemist|alcohol|beverages|cosmetics|hairdresser|tailor|laundry|dry_cleaning|optician|medical_supply)$"](6.55,-1.80,6.83,-1.50);
  nwr["name"]["tourism"~"^(hotel|hostel|guest_house|motel|attraction|museum|gallery|viewpoint|zoo|theme_park|apartment)$"](6.55,-1.80,6.83,-1.50);
  nwr["name"]["leisure"~"^(park|stadium|sports_centre|fitness_centre|playground|swimming_pool|garden|bowling_alley)$"](6.55,-1.80,6.83,-1.50);
  nwr["name"]["healthcare"~"^(hospital|clinic|doctor|pharmacy|dentist|laboratory|centre|nursing_home)$"](6.55,-1.80,6.83,-1.50);
  nwr["name"]["office"~"^(government|company|ngo|financial|insurance|telecommunication|educational_institution)$"](6.55,-1.80,6.83,-1.50);
  nwr["name"]["place"~"^(suburb|neighbourhood|quarter|village|town|city_district)$"](6.55,-1.80,6.83,-1.50);
  nwr["name"]["railway"~"^(station|halt|tram_stop)$"](6.55,-1.80,6.83,-1.50);
  nwr["name"]["aeroway"="aerodrome"](6.55,-1.80,6.83,-1.50);
  nwr["name"]["highway"="bus_stop"](6.55,-1.80,6.83,-1.50);
);
out center tags;
