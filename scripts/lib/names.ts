// Curated district names. Keys are `${stateCode}|${SoI District_C}`.
//
// Rules:
// - `name` replaces the default Title Case of the SoI name. Used for spelling fixes
//   (Baramula -> Baramulla) and pure renames where the area did not change
//   (Mewat -> Nuh, Hoshangabad -> Narmadapuram).
// - Where a later reorganisation changed the area (e.g. Warangal Urban -> Hanumakonda),
//   the SoI-era name stays and the new name is only an alternative, so the name
//   always matches the shape.
// - `alt` lists old names, other spellings and well-known short forms that should
//   be accepted as guesses. The SoI spelling is added automatically when it differs.
// - `wiki` is the English Wikipedia title, where it isn't "<name> district".

export interface NameOverride {
  name?: string;
  alt?: string[];
  wiki?: string;
}

export const NAME_OVERRIDES: Record<string, NameOverride> = {
  // Andhra Pradesh
  'AP|ANANTAPUR': { alt: ['Anantapuramu', 'Ananthapur', 'Ananthapuramu'] },
  'AP|POTTI SRIRAMULU NELLORE': { name: 'Nellore', alt: ['Sri Potti Sriramulu Nellore', 'SPSR Nellore', 'Potti Sriramulu Nellore'] },
  'AP|Y S R KADAPA': { name: 'YSR Kadapa', alt: ['Kadapa', 'Cuddapah', 'YSR'] },
  'AP|VISAKHAPATNAM': { alt: ['Vizag', 'Vishakhapatnam'] },
  'AP|VIZIANAGARAM': { alt: ['Vizianagram'] },
  // Arunachal Pradesh
  'AR|PAPUMPARE': { name: 'Papum Pare' },
  'AR|PAKKE KESSANG': { wiki: 'Pakke-Kessang district' },
  // Assam
  'AS|SIBSAGAR': { name: 'Sivasagar', alt: ['Sibsagar'] },
  'AS|MARIGAON': { name: 'Morigaon' },
  'AS|KAMRUP METRO': { name: 'Kamrup Metropolitan', alt: ['Kamrup Metro', 'Guwahati'] },
  'AS|SOUTH SALMARA MANCACHAR': { name: 'South Salmara-Mankachar' },
  'AS|DIMA HASAO': { alt: ['North Cachar Hills'] },
  // Bihar
  'BR|PASHCHIMI CHAMPARAN': { name: 'West Champaran', alt: ['Paschim Champaran', 'Pashchim Champaran'] },
  'BR|PURBI CHAMPARAN': { name: 'East Champaran', alt: ['Purba Champaran', 'Motihari'] },
  'BR|KAIMUR': { alt: ['Bhabua', 'Kaimur (Bhabua)'] },
  'BR|PURNIA': { alt: ['Purnea'] },
  'BR|MUNGER': { alt: ['Monghyr'] },
  'BR|SHEIKHPURA': { alt: ['Shekhpura'] },
  // Chhattisgarh
  'CT|DAKSHIN BASTAR DANTEWADA': { name: 'Dantewada', alt: ['South Bastar Dantewada'] },
  'CT|UTTAR BASTAR KANKER': { name: 'Kanker', alt: ['North Bastar Kanker'] },
  'CT|NARAINPUR': { name: 'Narayanpur' },
  'CT|RAJ NANDGAON': { name: 'Rajnandgaon' },
  'CT|JANJGIR - CHAMPA': { name: 'Janjgir-Champa' },
  'CT|KABIRDHAM': { alt: ['Kawardha'] },
  'CT|KOREA': { alt: ['Koriya'], wiki: 'Koriya district' },
  'CT|BALODA BAZAR': { alt: ['Balodabazar', 'Baloda Bazar-Bhatapara'] },
  'CT|BALRAMPUR': { alt: ['Balrampur-Ramanujganj'] },
  'CT|SURGUJA': { alt: ['Sarguja'] },
  // Dadra and Nagar Haveli and Daman and Diu
  'DH|DADRA & NAGAR HAVELI': { name: 'Dadra and Nagar Haveli', alt: ['Silvassa'] },
  // Delhi
  'DL|CENTRAL': { name: 'Central Delhi' },
  'DL|EAST': { name: 'East Delhi' },
  'DL|NORTH': { name: 'North Delhi' },
  'DL|NORTH EAST': { name: 'North East Delhi' },
  'DL|NORTH WEST': { name: 'North West Delhi' },
  'DL|SHAHADRA': { name: 'Shahdara' },
  'DL|SOUTH': { name: 'South Delhi' },
  'DL|SOUTH EAST': { name: 'South East Delhi' },
  'DL|SOUTH WEST': { name: 'South West Delhi' },
  'DL|WEST': { name: 'West Delhi' },
  // Gujarat
  'GJ|AHMADABAD': { name: 'Ahmedabad', alt: ['Amdavad'] },
  'GJ|BANAS KANTHA': { name: 'Banaskantha' },
  'GJ|SABAR KANTHA': { name: 'Sabarkantha' },
  'GJ|PANCH MAHALS': { name: 'Panchmahal', alt: ['Panchmahals'] },
  'GJ|KACHCHH': { name: 'Kutch', alt: ['Kachh', 'Kachchh'] },
  'GJ|MAHESANA': { name: 'Mehsana' },
  'GJ|DANGS': { name: 'Dang', alt: ['The Dangs'] },
  'GJ|CHHOTA UDEPUR': { name: 'Chhota Udaipur', alt: ['Chhotaudepur'] },
  'GJ|DEVBHUMI DWARKA': { alt: ['Dwarka'] },
  'GJ|GIR SOMNATH': { alt: ['Somnath'] },
  'GJ|VADODARA': { alt: ['Baroda'] },
  'GJ|ARAVALLI': { alt: ['Arvalli'] },
  // Haryana
  'HR|GURUGRAM': { alt: ['Gurgaon'] },
  'HR|MEWAT': { name: 'Nuh' },
  'HR|SONIPAT': { alt: ['Sonepat'] },
  'HR|HISAR': { alt: ['Hissar'] },
  'HR|YAMUNANAGAR': { alt: ['Yamuna Nagar'] },
  // Himachal Pradesh
  'HP|LAHUL & SPITI': { name: 'Lahaul and Spiti', alt: ['Lahaul Spiti'] },
  'HP|KULLU': { alt: ['Kulu'] },
  'HP|SHIMLA': { alt: ['Simla'] },
  'HP|SIRMAUR': { alt: ['Sirmour'] },
  // Jammu and Kashmir
  'JK|BADGAM': { name: 'Budgam' },
  'JK|BANDIPURA': { name: 'Bandipora' },
  'JK|BARAMULA': { name: 'Baramulla' },
  'JK|PUNCH': { name: 'Poonch' },
  'JK|RAJAURI': { name: 'Rajouri' },
  'JK|RIASI': { alt: ['Reasi'], wiki: 'Reasi district' },
  'JK|SHUPIYAN': { name: 'Shopian' },
  // Jharkhand
  'JH|KODARMA': { name: 'Koderma' },
  'JH|EAST SINGHBHUM': { alt: ['Purbi Singhbhum', 'Jamshedpur'] },
  'JH|WEST SINGHBHUM': { alt: ['Pashchimi Singhbhum'] },
  'JH|SARAIKELA-KHARSAWAN': { alt: ['Seraikela Kharsawan', 'Saraikela'], wiki: 'Seraikela Kharsawan district' },
  'JH|PALAMU': { alt: ['Palamau'] },
  'JH|SAHIBGANJ': { alt: ['Sahebganj'] },
  'JH|HAZARIBAGH': { alt: ['Hazaribag'] },
  // Karnataka
  'KA|BALLARI': { alt: ['Bellary'] },
  'KA|BELAGAVI': { alt: ['Belgaum'] },
  'KA|KALABURAGI': { alt: ['Gulbarga'] },
  'KA|MYSURU': { alt: ['Mysore'] },
  'KA|SHIVAMOGGA': { alt: ['Shimoga'] },
  'KA|TUMAKURU': { alt: ['Tumkur'] },
  'KA|VIJAYAPURA': { alt: ['Bijapur'] },
  'KA|CHIKKAMAGALURU': { alt: ['Chikmagalur'] },
  'KA|CHIK BALLAPUR': { name: 'Chikkaballapur', alt: ['Chikkaballapura'] },
  'KA|RAMANAGARAM': { name: 'Ramanagara', alt: ['Bengaluru South'] },
  'KA|DAKSHINA KANNADA': { alt: ['South Canara', 'Mangaluru', 'Mangalore'] },
  'KA|UTTARA KANNADA': { alt: ['North Canara', 'Karwar'] },
  'KA|BENGALURU URBAN': { alt: ['Bangalore Urban', 'Bangalore', 'Bengaluru'] },
  'KA|BENGALURU RURAL': { alt: ['Bangalore Rural'] },
  'KA|BAGALKOT': { alt: ['Bagalkote'] },
  'KA|DAVANGERE': { alt: ['Davanagere'] },
  'KA|CHAMARAJANAGAR': { alt: ['Chamarajanagara'] },
  'KA|KODAGU': { alt: ['Coorg'] },
  'KA|YADGIR': { alt: ['Yadagiri'] },
  // Kerala
  'KL|THIRUVANANTHAPURAM': { alt: ['Trivandrum'] },
  'KL|KOZHIKODE': { alt: ['Calicut'] },
  'KL|ALAPPUZHA': { alt: ['Alleppey'] },
  'KL|KOLLAM': { alt: ['Quilon'] },
  'KL|TRISSUR': { name: 'Thrissur', alt: ['Trichur'] },
  'KL|KANNUR': { alt: ['Cannanore'] },
  'KL|PALAKKAD': { alt: ['Palghat'] },
  'KL|PATTANAMTHITTA': { name: 'Pathanamthitta' },
  'KL|ERNAKULAM': { alt: ['Kochi', 'Cochin'] },
  'KL|KASARAGOD': { alt: ['Kasargod'] },
  'KL|WAYANAD': { alt: ['Wynad'] },
  // Ladakh
  'LA|LEH': { alt: ['Leh Ladakh'] },
  // Madhya Pradesh
  'MP|NARSHIMAPURA': { name: 'Narsinghpur', alt: ['Narsimhapur'] },
  'MP|EAST NIMAR': { name: 'Khandwa', alt: ['East Nimar'] },
  'MP|WEST NIMAR': { name: 'Khargone', alt: ['West Nimar'] },
  'MP|NIMACH': { name: 'Neemuch' },
  'MP|NIVARI': { name: 'Niwari' },
  'MP|HOSHANGABAD': { name: 'Narmadapuram', alt: ['Hoshangabad'] },
  'MP|AGAR MALWA': { alt: ['Agar'] },
  'MP|BARWANI': { alt: ['Badwani'] },
  'MP|ASHOKNAGAR': { alt: ['Ashok Nagar'] },
  // Maharashtra
  'MH|AHAMADNAGAR': { name: 'Ahilyanagar', alt: ['Ahmednagar', 'Ahmadnagar'] },
  'MH|AMARAVATI': { name: 'Amravati' },
  'MH|AURANGABAD': { name: 'Chhatrapati Sambhajinagar', alt: ['Aurangabad', 'Sambhajinagar'] },
  'MH|BID': { name: 'Beed', alt: ['Bhir'] },
  'MH|RAYGAD': { name: 'Raigad', alt: ['Kolaba'] },
  'MH|SUB URBAN MUMBAI': { name: 'Mumbai Suburban', alt: ['Bombay Suburban'] },
  'MH|MUMBAI CITY': { alt: ['Mumbai', 'Bombay'] },
  'MH|USMANABAD': { name: 'Dharashiv', alt: ['Osmanabad'] },
  'MH|GONDIA': { alt: ['Gondiya'] },
  'MH|BULDHANA': { alt: ['Buldana'] },
  'MH|NASHIK': { alt: ['Nasik'] },
  'MH|PUNE': { alt: ['Poona'] },
  'MH|SOLAPUR': { alt: ['Sholapur'] },
  'MH|THANE': { alt: ['Thana'] },
  'MH|DHULE': { alt: ['Dhulia'] },
  'MH|YAVATMAL': { alt: ['Yeotmal'] },
  'MH|CHANDRAPUR': { alt: ['Chanda'] },
  // Manipur
  'MN|NONEI': { name: 'Noney', alt: ['Nonei'] },
  // Meghalaya
  'ML|RI-BHOI': { alt: ['Ri Bhoi'] },
  // Mizoram
  'MZ|SAIHA': { name: 'Siaha' },
  // Nagaland
  'NL|PAREN': { name: 'Peren' },
  // Odisha
  'OR|BALASORE (BALESHWAR)': { name: 'Balasore', alt: ['Baleshwar'] },
  'OR|BAUDH (BAUDA)': { name: 'Boudh', alt: ['Baudh', 'Bauda'] },
  'OR|BOLANGIR (BALANGIR)': { name: 'Balangir', alt: ['Bolangir'] },
  'OR|KEONJHAR (KENDUJHAR)': { name: 'Keonjhar', alt: ['Kendujhar'] },
  'OR|ANUGUL': { name: 'Angul' },
  'OR|JAJAPUR': { name: 'Jajpur' },
  'OR|KENDRAPARHA': { name: 'Kendrapara' },
  'OR|NUAPARHA': { name: 'Nuapada' },
  'OR|RAYAGARHA': { name: 'Rayagada' },
  'OR|BARAGARH': { name: 'Bargarh' },
  'OR|KHORDHA': { alt: ['Khurda', 'Khurdha', 'Bhubaneswar'] },
  'OR|DEOGARH': { alt: ['Debagarh'] },
  'OR|SUBARNAPUR': { alt: ['Sonepur'] },
  'OR|NABARANGAPUR': { alt: ['Nabarangpur'] },
  'OR|KANDHAMAL': { alt: ['Phulbani'] },
  // Puducherry
  'PY|PUDUCHERRY': { alt: ['Pondicherry'] },
  // Punjab
  'PB|SAS NAGAR (SAHIBZADA AJIT SINGH NAGAR)': { name: 'SAS Nagar', alt: ['Sahibzada Ajit Singh Nagar', 'Mohali'] },
  'PB|SHAHID BHAGAT SINGH NAGAR': { alt: ['SBS Nagar', 'Nawanshahr'] },
  'PB|FIROZPUR': { alt: ['Ferozepur', 'Firozepur'] },
  'PB|RUPNAGAR': { alt: ['Ropar'] },
  'PB|SRI MUKTSAR SAHIB': { alt: ['Muktsar'] },
  'PB|BATHINDA': { alt: ['Bhatinda'] },
  // Rajasthan
  'RJ|CHITTAURGARH': { name: 'Chittorgarh' },
  'RJ|DHAULPUR': { name: 'Dholpur' },
  'RJ|JALOR': { name: 'Jalore' },
  'RJ|JHUNJHUNUN': { name: 'Jhunjhunu' },
  'RJ|RAJ SAMAND': { name: 'Rajsamand' },
  'RJ|GANGANAGAR': { name: 'Sri Ganganagar', alt: ['Shri Ganganagar'] },
  // Sikkim (renamed and partly reorganised in 2021; SoI shows the earlier four)
  'SK|EAST': { name: 'East Sikkim', alt: ['Gangtok'] },
  'SK|NORTH': { name: 'North Sikkim', alt: ['Mangan'] },
  'SK|SOUTH': { name: 'South Sikkim', alt: ['Namchi'] },
  'SK|WEST': { name: 'West Sikkim', alt: ['Gyalshing', 'Geyzing'] },
  // Tamil Nadu
  'TN|TENI': { name: 'Theni' },
  'TN|TUTICORIN': { name: 'Thoothukudi', alt: ['Tuticorin'] },
  'TN|TIRUCHIRAPALLI': { name: 'Tiruchirappalli', alt: ['Trichy', 'Tiruchi'] },
  'TN|NILGIRIS': { name: 'The Nilgiris', alt: ['Nilgiris', 'Ooty'] },
  'TN|VILLUPURAM': { name: 'Viluppuram' },
  'TN|RANIPPETTAI': { name: 'Ranipet' },
  'TN|KALLAKKURICHI': { name: 'Kallakurichi' },
  'TN|TIRUPPATTUR': { name: 'Tirupathur' },
  'TN|KANCHIPURAM': { alt: ['Kancheepuram'] },
  'TN|KANYAKUMARI': { alt: ['Kanniyakumari'] },
  'TN|THIRUVARUR': { alt: ['Tiruvarur'] },
  'TN|TIRUVALLUR': { alt: ['Thiruvallur'] },
  'TN|TIRUVANNAMALAI': { alt: ['Thiruvannamalai'] },
  'TN|TIRUNELVELI': { alt: ['Tinnevelly'] },
  'TN|TIRUPPUR': { alt: ['Tirupur'] },
  'TN|PUDUKKOTTAI': { alt: ['Pudukottai'] },
  'TN|SIVAGANGA': { alt: ['Sivagangai'] },
  'TN|COIMBATORE': { alt: ['Kovai'] },
  'TN|CHENNAI': { alt: ['Madras'] },
  'TN|THANJAVUR': { alt: ['Tanjore'] },
  'TN|RAMANATHAPURAM': { alt: ['Ramnad'] },
  // Telangana
  'TG|RANJANNA SIRCILLA': { name: 'Rajanna Sircilla', alt: ['Sircilla'] },
  'TG|WARANGAL (URBAN)': { name: 'Warangal Urban', alt: ['Hanumakonda', 'Hanamkonda'] },
  'TG|WARANGAL (RURAL)': { name: 'Warangal Rural' },
  'TG|KUMURAM BHEEM': { alt: ['Komaram Bheem', 'Kumuram Bheem Asifabad', 'Asifabad'] },
  'TG|JAYASHANKAR BHUPALAPALLY': { alt: ['Jayashankar Bhupalpally', 'Bhupalpally'], wiki: 'Jayashankar Bhupalpally district' },
  'TG|JOGULAMBA GADWAL': { alt: ['Gadwal'] },
  'TG|MEDCHAL-MALKAJGIRI': { alt: ['Medchal', 'Malkajgiri'] },
  'TG|YADADRI BHUVANAGIRI': { alt: ['Yadadri', 'Bhongir'] },
  'TG|BHADRADRI KOTHAGUDEM': { alt: ['Kothagudem'] },
  'TG|RANGAREDDY': { alt: ['Ranga Reddy'] },
  'TG|MAHABUBNAGAR': { alt: ['Mahbubnagar'] },
  'TG|NAGARKURNOOL': { alt: ['Nagar Kurnool'] },
  // Tripura
  'TR|SEPAHIJALA': { alt: ['Sipahijala'] },
  'TR|UNOKOTI': { alt: ['Unakoti'], wiki: 'Unakoti district' },
  // Uttar Pradesh
  'UP|GAZIPUR': { name: 'Ghazipur' },
  'UP|RAIBEARELI': { name: 'Rae Bareli', alt: ['Raebareli', 'Raibareli'] },
  'UP|KHERI': { name: 'Lakhimpur Kheri', alt: ['Kheri'] },
  'UP|GAUTAMBUDHNAGAR': { name: 'Gautam Buddha Nagar', alt: ['Noida'] },
  'UP|SANTKABIRNAGAR': { name: 'Sant Kabir Nagar' },
  'UP|AMBEDKARNAGAR': { name: 'Ambedkar Nagar' },
  'UP|SHRAWASTI': { name: 'Shravasti' },
  'UP|KANPUR': { name: 'Kanpur Nagar', alt: ['Kanpur'] },
  'UP|BHADOHI': { alt: ['Sant Ravidas Nagar'] },
  'UP|AMROHA': { alt: ['Jyotiba Phule Nagar'] },
  'UP|HATHRAS': { alt: ['Mahamaya Nagar'] },
  'UP|KASGANJ': { alt: ['Kanshiram Nagar'] },
  'UP|SHAMLI': { alt: ['Prabuddh Nagar'] },
  'UP|AYODHYA': { alt: ['Faizabad'] },
  'UP|PRAYAGRAJ': { alt: ['Allahabad'] },
  'UP|SIDDHARTHNAGAR': { alt: ['Siddharth Nagar'] },
  'UP|KUSHINAGAR': { alt: ['Padrauna'] },
  'UP|BUDAUN': { alt: ['Badaun'] },
  'UP|VARANASI': { alt: ['Banaras', 'Benares', 'Kashi'] },
  'UP|BAGHPAT': { alt: ['Bagpat'] },
  'UP|HAPUR': { alt: ['Panchsheel Nagar'] },
  'UP|SAMBHAL': { alt: ['Bhim Nagar'] },
  'UP|KANPUR DEHAT': { alt: ['Ramabai Nagar'] },
  // Uttarakhand
  'UK|PAURI GARHWAL': { alt: ['Garhwal', 'Pauri'] },
  'UK|TEHRI GARHWAL': { alt: ['Tehri'] },
  'UK|UDHAM SINGH NAGAR': { alt: ['US Nagar'] },
  'UK|HARIDWAR': { alt: ['Hardwar'] },
  'UK|DEHRADUN': { alt: ['Dehra Dun'] },
  // West Bengal
  'WB|HAORA': { name: 'Howrah' },
  'WB|HUGLI': { name: 'Hooghly' },
  'WB|DARJILING': { name: 'Darjeeling' },
  'WB|KOCH BIHAR': { name: 'Cooch Behar' },
  'WB|MALDAH': { name: 'Malda' },
  'WB|PURULIYA': { name: 'Purulia' },
  'WB|ALIPUR DUAR': { name: 'Alipurduar' },
  'WB|NORTH TWENTY-FOUR PARGANAS': { name: 'North 24 Parganas', alt: ['North Twenty Four Parganas', 'Uttar 24 Parganas'] },
  'WB|SOUTH TWENTY-FOUR PARGANAS': { name: 'South 24 Parganas', alt: ['South Twenty Four Parganas', 'Dakshin 24 Parganas'] },
  'WB|PASCHIM BARDDHAMAN': { name: 'Paschim Bardhaman', alt: ['West Bardhaman', 'West Burdwan'] },
  'WB|PURBA BARDDHAMAN': { name: 'Purba Bardhaman', alt: ['East Bardhaman', 'East Burdwan'] },
  'WB|PASCHIM MEDINIPUR': { alt: ['West Midnapore', 'West Medinipur'] },
  'WB|PURBA MEDINIPUR': { alt: ['East Midnapore', 'East Medinipur'] },
  'WB|DAKSHIN DINAJPUR': { alt: ['South Dinajpur'] },
  'WB|UTTAR DINAJPUR': { alt: ['North Dinajpur'] },
  'WB|KOLKATA': { alt: ['Calcutta'] },
};

/**
 * Tiny or urban districts kept out of the daily pool (still playable in practice mode).
 * Anything under MICRO_AREA_KM2 is also excluded automatically.
 */
export const MICRO_DISTRICTS = new Set<string>([
  'DL|CENTRAL', 'DL|EAST', 'DL|NEW DELHI', 'DL|NORTH', 'DL|NORTH EAST', 'DL|NORTH WEST',
  'DL|SHAHADRA', 'DL|SOUTH', 'DL|SOUTH EAST', 'DL|SOUTH WEST', 'DL|WEST',
  'MH|MUMBAI CITY', 'MH|SUB URBAN MUMBAI', 'WB|KOLKATA', 'TN|CHENNAI', 'TG|HYDERABAD',
  'CH|CHANDIGARH', 'PY|PUDUCHERRY', 'PY|KARAIKAL', 'PY|MAHE', 'PY|YANAM',
  'DH|DAMAN', 'DH|DIU', 'LD|LAKSHADWEEP',
]);
export const MICRO_AREA_KM2 = 300;

/**
 * Districts with a state or UT capital, a major city or a famous landmark: rated "easy".
 * Everything else is rated by area (see build-data.ts).
 */
export const WELL_KNOWN = new Set<string>([
  'MH|PUNE', 'MH|THANE', 'MH|NAGPUR', 'MH|NASHIK', 'MH|AURANGABAD', 'MH|MUMBAI CITY', 'MH|SUB URBAN MUMBAI',
  'GJ|AHMADABAD', 'GJ|SURAT', 'GJ|VADODARA', 'GJ|RAJKOT', 'GJ|GANDHINAGAR', 'GJ|KACHCHH',
  'RJ|JAIPUR', 'RJ|JODHPUR', 'RJ|UDAIPUR', 'RJ|KOTA', 'RJ|AJMER', 'RJ|JAISALMER', 'RJ|BIKANER',
  'UP|LUCKNOW', 'UP|KANPUR', 'UP|AGRA', 'UP|VARANASI', 'UP|PRAYAGRAJ', 'UP|GHAZIABAD',
  'UP|GAUTAMBUDHNAGAR', 'UP|MEERUT', 'UP|MATHURA', 'UP|AYODHYA', 'UP|GORAKHPUR',
  'MP|BHOPAL', 'MP|INDORE', 'MP|JABALPUR', 'MP|GWALIOR', 'MP|UJJAIN',
  'BR|PATNA', 'BR|GAYA', 'JH|RANCHI', 'JH|DHANBAD', 'JH|EAST SINGHBHUM',
  'WB|KOLKATA', 'WB|HAORA', 'WB|DARJILING', 'OR|KHORDHA', 'OR|CUTTACK', 'OR|PURI',
  'CT|RAIPUR', 'TG|HYDERABAD', 'TG|RANGAREDDY', 'AP|VISAKHAPATNAM', 'AP|KRISHNA', 'AP|GUNTUR',
  'KA|BENGALURU URBAN', 'KA|MYSURU', 'KA|DAKSHINA KANNADA', 'TN|CHENNAI', 'TN|COIMBATORE',
  'TN|MADURAI', 'TN|KANYAKUMARI', 'TN|NILGIRIS', 'KL|THIRUVANANTHAPURAM', 'KL|ERNAKULAM',
  'KL|KOZHIKODE', 'PB|AMRITSAR', 'PB|LUDHIANA', 'HR|GURUGRAM', 'HR|FARIDABAD', 'UK|DEHRADUN',
  'UK|HARIDWAR', 'UK|NAINITAL', 'HP|SHIMLA', 'HP|KULLU', 'JK|SRINAGAR', 'JK|JAMMU',
  'LA|LEH', 'AS|KAMRUP METRO', 'ML|EAST KHASI HILLS', 'MN|IMPHAL WEST', 'MZ|AIZAWL', 'NL|KOHIMA',
  'TR|WEST TRIPURA', 'SK|EAST', 'AR|PAPUMPARE', 'AR|TAWANG', 'GA|NORTH GOA', 'GA|SOUTH GOA',
  'CH|CHANDIGARH', 'PY|PUDUCHERRY', 'AN|SOUTH ANDAMAN', 'LD|LAKSHADWEEP', 'DH|DADRA & NAGAR HAVELI',
]);
