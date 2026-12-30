import { MotorcycleCategory as C } from '../../constants/MotorcycleCategory'

// Chiffres constructeur publiés (millésimes 2024-2025). Les prix France sont
// indicatifs et le poids est en ordre de marche quand il est publié : à
// vérifier avant le lancement.

const commons = (file: string) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=200`

export const CATALOGUE_BRANDS: { name: string; icon: string }[] = [
  { name: 'KTM', icon: commons('KTM-Logo.svg') },
  { name: 'Triumph', icon: commons('Triumph_Motorcycles_logo_and_claim_2015.svg') },
  { name: 'Aprilia', icon: commons('Aprilia-logo.svg') },
  { name: 'Harley-Davidson', icon: commons('Harley_Davidson_orange_logo.svg') },
  { name: 'Royal Enfield', icon: commons('Royal_Enfield_logo.svg') },
  { name: 'Husqvarna', icon: commons('Husqvarna_Logo.png') },
  { name: 'Moto Guzzi', icon: commons('Moto_Guzzi_Logo_noBG.jpg') },
  { name: 'CFMoto', icon: commons('CFMOTO_Logo.svg') }
]

export interface ICatalogueEntry {
  brand: string
  name: string
  year: number
  category: C
  engine_size: number
  horsePower: number
  torque: number
  weight: number
  price: number
  isAvailableA2: boolean
  consumption?: number
  speedMax?: number
}

const bike = (
  brand: string,
  name: string,
  year: number,
  category: C,
  engine_size: number,
  horsePower: number,
  torque: number,
  weight: number,
  price: number,
  isAvailableA2: boolean,
  extra: { consumption?: number; speedMax?: number } = {}
): ICatalogueEntry => ({
  brand,
  name,
  year,
  category,
  engine_size,
  horsePower,
  torque,
  weight,
  price,
  isAvailableA2,
  ...extra
})

// Ordre : marque, modèle, année, catégorie, cm³, ch, Nm, kg, prix €, A2.
export const CATALOGUE_MOTORCYCLES: ICatalogueEntry[] = [
  // Honda
  bike('Honda', 'CB500 Hornet', 2024, C.ROADSTER, 471, 48, 43, 188, 6599, true, { consumption: 3.6 }),
  bike('Honda', 'NX500', 2024, C.ADVENTURE, 471, 48, 43, 196, 7199, true, { consumption: 3.6 }),
  bike('Honda', 'CMX500 Rebel', 2024, C.CUSTOM, 471, 46, 43, 191, 6699, true, { consumption: 3.6 }),
  bike('Honda', 'CB650R', 2024, C.ROADSTER, 649, 95, 63, 207, 8999, true, { consumption: 5.0 }),
  bike('Honda', 'CBR650R', 2024, C.SPORTSBIKE, 649, 95, 63, 209, 9699, true, { consumption: 5.0 }),
  bike('Honda', 'CB750 Hornet', 2025, C.ROADSTER, 755, 92, 75, 192, 7999, true, { consumption: 4.3 }),
  bike('Honda', 'XL750 Transalp', 2025, C.ADVENTURE, 755, 92, 75, 210, 10499, true, { consumption: 4.4 }),
  bike('Honda', 'CB1000 Hornet', 2025, C.ROADSTER, 1000, 152, 104, 211, 10999, false),
  bike('Honda', 'CMX1100 Rebel', 2024, C.CUSTOM, 1084, 87, 98, 223, 11299, true, { consumption: 4.8 }),
  bike('Honda', 'NT1100', 2024, C.SPORT_TOURING, 1084, 102, 112, 238, 15499, false, { consumption: 5.2 }),
  bike('Honda', 'CRF1100L Africa Twin Adventure Sports', 2024, C.ADVENTURE, 1084, 102, 112, 243, 17999, false, { consumption: 5.0 }),
  bike('Honda', 'GL1800 Gold Wing Tour', 2024, C.TOURING, 1833, 126, 170, 390, 37699, false, { consumption: 5.6 }),

  // Kawasaki
  bike('Kawasaki', 'Z500', 2024, C.ROADSTER, 451, 45, 42.6, 167, 5999, true, { consumption: 4.0 }),
  bike('Kawasaki', 'Ninja 500', 2024, C.SPORTSBIKE, 451, 45, 42.6, 171, 6499, true, { consumption: 4.0 }),
  bike('Kawasaki', 'Eliminator 500', 2024, C.CUSTOM, 451, 45, 42.6, 176, 6599, true),
  bike('Kawasaki', 'Ninja ZX-4RR', 2024, C.SPORTSBIKE, 399, 77, 39, 188, 9999, true),
  bike('Kawasaki', 'Versys 650', 2025, C.ADVENTURE, 649, 67, 61, 219, 8899, true, { consumption: 4.7 }),
  bike('Kawasaki', 'Vulcan S', 2024, C.CUSTOM, 649, 61, 62.4, 229, 8199, true),
  bike('Kawasaki', 'Z900', 2025, C.ROADSTER, 948, 124, 97.4, 212, 10499, true, { consumption: 5.9 }),
  bike('Kawasaki', 'Z900RS', 2025, C.ROADSTER, 948, 111, 98.5, 215, 13399, false, { consumption: 5.9 }),
  bike('Kawasaki', 'Ninja 1100SX', 2025, C.SPORT_TOURING, 1099, 136, 113, 235, 15999, false, { consumption: 6.1 }),
  bike('Kawasaki', 'Ninja ZX-10R', 2025, C.SPORTSBIKE, 998, 203, 114.9, 207, 21299, false),
  bike('Kawasaki', 'Ninja H2 SX SE', 2024, C.SPORT_TOURING, 998, 200, 137, 267, 28899, false, { consumption: 6.6 }),

  // Suzuki
  bike('Suzuki', 'GSX-8S', 2024, C.ROADSTER, 776, 83, 78, 202, 8899, true, { consumption: 4.2 }),
  bike('Suzuki', 'GSX-8R', 2024, C.SPORTSBIKE, 776, 83, 78, 205, 9999, true, { consumption: 4.2 }),
  bike('Suzuki', 'V-Strom 800DE', 2024, C.ADVENTURE, 776, 84, 78, 230, 11699, true, { consumption: 4.3 }),
  bike('Suzuki', 'V-Strom 1050DE', 2024, C.ADVENTURE, 1037, 107, 100, 252, 15399, false, { consumption: 5.0 }),
  bike('Suzuki', 'GSX-S1000', 2024, C.ROADSTER, 999, 152, 106, 214, 13299, false, { consumption: 6.4 }),
  bike('Suzuki', 'GSX-S1000GT', 2024, C.SPORT_TOURING, 999, 152, 106, 226, 15299, false, { consumption: 6.0 }),
  bike('Suzuki', 'Hayabusa', 2024, C.SPORTSBIKE, 1340, 190, 150, 264, 21499, false, { consumption: 7.0, speedMax: 299 }),

  // Yamaha
  bike('Yamaha', 'MT-03', 2025, C.ROADSTER, 321, 42, 29.6, 168, 5999, true, { consumption: 3.8 }),
  bike('Yamaha', 'YZF-R3', 2025, C.SPORTSBIKE, 321, 42, 29.6, 169, 6499, true, { consumption: 3.8 }),
  bike('Yamaha', 'YZF-R7', 2024, C.SPORTSBIKE, 689, 73, 67, 188, 9999, true, { consumption: 4.2 }),
  bike('Yamaha', 'XSR700', 2024, C.ROADSTER, 689, 73, 67, 186, 8999, true, { consumption: 4.3 }),
  bike('Yamaha', 'Tracer 7', 2024, C.SPORT_TOURING, 689, 73, 67, 196, 10499, true, { consumption: 4.3 }),
  bike('Yamaha', 'MT-09', 2024, C.ROADSTER, 890, 119, 93, 193, 10599, false, { consumption: 5.0 }),
  bike('Yamaha', 'XSR900', 2024, C.ROADSTER, 890, 119, 93, 193, 11699, false, { consumption: 5.0 }),
  bike('Yamaha', 'Tracer 9 GT', 2025, C.SPORT_TOURING, 890, 119, 93, 223, 16499, false, { consumption: 5.0 }),
  bike('Yamaha', 'MT-10', 2025, C.ROADSTER, 998, 166, 112, 212, 16999, false, { consumption: 7.6 }),

  // BMW
  bike('BMW', 'G 310 R', 2024, C.ROADSTER, 313, 34, 28, 164, 5500, true, { consumption: 3.3 }),
  bike('BMW', 'G 310 GS', 2024, C.ADVENTURE, 313, 34, 28, 175, 6450, true, { consumption: 3.3 }),
  bike('BMW', 'F 800 GS', 2024, C.ADVENTURE, 895, 87, 91, 227, 12300, true, { consumption: 4.2 }),
  bike('BMW', 'F 900 R', 2025, C.ROADSTER, 895, 105, 93, 211, 10400, false, { consumption: 4.3 }),
  bike('BMW', 'F 900 GS', 2024, C.ADVENTURE, 895, 105, 93, 219, 14700, false, { consumption: 4.3 }),
  bike('BMW', 'R 1300 GS', 2024, C.ADVENTURE, 1300, 145, 149, 237, 20550, false, { consumption: 4.8 }),
  bike('BMW', 'R 1300 RT', 2025, C.TOURING, 1300, 145, 149, 281, 24000, false),
  bike('BMW', 'S 1000 R', 2025, C.ROADSTER, 999, 170, 114, 199, 17900, false, { consumption: 6.4 }),
  bike('BMW', 'M 1000 RR', 2025, C.SPORTSBIKE, 999, 218, 113, 193, 35000, false, { speedMax: 314 }),
  bike('BMW', 'K 1600 GTL', 2024, C.TOURING, 1649, 160, 180, 350, 30000, false),
  bike('BMW', 'R 18', 2024, C.CUSTOM, 1802, 91, 158, 345, 21950, false, { consumption: 5.6 }),

  // Ducati
  bike('Ducati', 'Scrambler Icon', 2025, C.ROADSTER, 803, 73, 65, 185, 10590, true, { consumption: 5.2 }),
  bike('Ducati', 'Monster', 2025, C.ROADSTER, 937, 111, 93, 188, 12590, true, { consumption: 5.2 }),
  bike('Ducati', 'Hypermotard 698 Mono', 2024, C.SUPERMOTARD, 659, 77.5, 63, 160, 12990, true),
  bike('Ducati', 'Streetfighter V2', 2024, C.ROADSTER, 955, 153, 101.4, 200, 16590, false),
  bike('Ducati', 'DesertX', 2024, C.ADVENTURE, 937, 110, 92, 223, 17390, false),
  bike('Ducati', 'Multistrada V2 S', 2025, C.ADVENTURE, 890, 115, 92, 218, 18000, false),
  bike('Ducati', 'Diavel V4', 2024, C.CUSTOM, 1158, 168, 126, 236, 27290, false),
  bike('Ducati', 'Panigale V4 S', 2025, C.SPORTSBIKE, 1103, 216, 120.9, 187, 31990, false),

  // KTM
  bike('KTM', '390 Duke', 2024, C.ROADSTER, 399, 45, 39, 165, 5999, true),
  bike('KTM', '390 Adventure', 2025, C.ADVENTURE, 399, 45, 39, 182, 6999, true),
  bike('KTM', '690 SMC R', 2024, C.SUPERMOTARD, 693, 74, 73.5, 159, 11999, true),
  bike('KTM', '790 Duke', 2024, C.ROADSTER, 799, 105, 87, 187, 9299, true),
  bike('KTM', '890 Adventure R', 2024, C.ADVENTURE, 889, 105, 100, 210, 15000, false),
  bike('KTM', '990 Duke', 2024, C.ROADSTER, 947, 123, 103, 199, 13999, false),
  bike('KTM', '1290 Super Adventure S', 2024, C.ADVENTURE, 1301, 160, 138, 245, 20999, false),
  bike('KTM', '1390 Super Duke R Evo', 2024, C.ROADSTER, 1350, 190, 145, 212, 22999, false),

  // Triumph
  bike('Triumph', 'Speed 400', 2024, C.ROADSTER, 398, 40, 37.5, 170, 5445, true),
  bike('Triumph', 'Trident 660', 2024, C.ROADSTER, 660, 81, 64, 189, 8095, true, { consumption: 4.7 }),
  bike('Triumph', 'Tiger Sport 660', 2024, C.SPORT_TOURING, 660, 81, 64, 206, 9700, true, { consumption: 4.7 }),
  bike('Triumph', 'Daytona 660', 2024, C.SPORTSBIKE, 660, 95, 69, 201, 9995, true),
  bike('Triumph', 'Street Triple 765 R', 2024, C.ROADSTER, 765, 120, 80, 189, 10995, false),
  bike('Triumph', 'Tiger 900 GT', 2024, C.ADVENTURE, 888, 108, 90, 222, 15000, false),
  bike('Triumph', 'Bonneville T120', 2024, C.ROADSTER, 1200, 80, 105, 236, 14000, false),
  bike('Triumph', 'Tiger 1200 GT Pro', 2024, C.ADVENTURE, 1160, 150, 130, 245, 21000, false),
  bike('Triumph', 'Speed Triple 1200 RS', 2025, C.ROADSTER, 1160, 183, 128, 199, 20000, false),
  bike('Triumph', 'Rocket 3 R', 2024, C.CUSTOM, 2458, 182, 225, 316, 25000, false),

  // Aprilia
  bike('Aprilia', 'RS 457', 2024, C.SPORTSBIKE, 457, 48, 43.5, 175, 6999, true),
  bike('Aprilia', 'RS 660', 2024, C.SPORTSBIKE, 659, 100, 67, 183, 11999, true),
  bike('Aprilia', 'Tuono 660', 2024, C.ROADSTER, 659, 95, 67, 183, 11000, true),
  bike('Aprilia', 'Tuareg 660', 2024, C.ADVENTURE, 659, 80, 70, 204, 13000, true),
  bike('Aprilia', 'Tuono V4 Factory', 2024, C.ROADSTER, 1077, 175, 121, 209, 22000, false),
  bike('Aprilia', 'RSV4 Factory', 2024, C.SPORTSBIKE, 1099, 217, 125, 202, 26000, false),

  // Harley-Davidson
  bike('Harley-Davidson', 'Nightster 975', 2024, C.CUSTOM, 975, 90, 95, 221, 15000, false),
  bike('Harley-Davidson', 'Sportster S', 2024, C.CUSTOM, 1252, 121, 125, 228, 18000, false),
  bike('Harley-Davidson', 'Pan America 1250 Special', 2024, C.ADVENTURE, 1252, 150, 128, 258, 22000, false),
  bike('Harley-Davidson', 'Fat Boy 114', 2024, C.CUSTOM, 1868, 94, 155, 317, 26000, false),
  bike('Harley-Davidson', 'Street Glide', 2024, C.TOURING, 1923, 107, 176, 368, 33000, false),

  // Royal Enfield
  bike('Royal Enfield', 'Classic 350', 2024, C.CUSTOM, 349, 20, 27, 195, 4600, true),
  bike('Royal Enfield', 'Guerrilla 450', 2024, C.ROADSTER, 452, 40, 40, 185, 5590, true),
  bike('Royal Enfield', 'Himalayan 450', 2024, C.ADVENTURE, 452, 40, 40, 196, 6190, true),
  bike('Royal Enfield', 'Interceptor 650', 2024, C.ROADSTER, 648, 47, 52, 218, 7000, true),
  bike('Royal Enfield', 'Continental GT 650', 2024, C.ROADSTER, 648, 47, 52, 214, 7400, true),
  bike('Royal Enfield', 'Super Meteor 650', 2024, C.CUSTOM, 648, 47, 52.3, 241, 7700, true),

  // Husqvarna
  bike('Husqvarna', 'Vitpilen 401', 2024, C.ROADSTER, 399, 45, 39, 165, 5999, true),
  bike('Husqvarna', '701 Supermoto', 2024, C.SUPERMOTARD, 693, 74, 73.5, 156, 12000, true),
  bike('Husqvarna', 'Svartpilen 801', 2024, C.ROADSTER, 799, 105, 87, 190, 10499, true),
  bike('Husqvarna', 'Norden 901', 2024, C.ADVENTURE, 889, 105, 100, 220, 14000, false),

  // Moto Guzzi
  bike('Moto Guzzi', 'V7 Stone', 2024, C.ROADSTER, 853, 67, 79, 223, 9199, true),
  bike('Moto Guzzi', 'V85 TT', 2024, C.ADVENTURE, 853, 76, 82, 230, 12000, true),
  bike('Moto Guzzi', 'V100 Mandello', 2024, C.SPORT_TOURING, 1042, 115, 105, 233, 15500, false),
  bike('Moto Guzzi', 'Stelvio', 2024, C.ADVENTURE, 1042, 115, 105, 246, 16500, false),

  // CFMoto
  bike('CFMoto', '450SR', 2024, C.SPORTSBIKE, 450, 50, 39, 168, 5999, true),
  bike('CFMoto', '450MT', 2024, C.ADVENTURE, 449, 44, 44, 175, 6290, true),
  bike('CFMoto', '700CL-X Heritage', 2024, C.ROADSTER, 693, 74, 68, 196, 6990, true),
  bike('CFMoto', '800MT Sport', 2024, C.ADVENTURE, 799, 95, 77, 231, 9990, true)
]
