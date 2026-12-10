/**
 * Illinois EMS Systems (IDPH "EMS System Listing", downloaded 2026-12-10; source file docs/ems/illinois/ems-systems.json).
 * The 4-digit code is the "Illinois EMS System Number" every Illinois EMS record must carry.
 */
export interface IllinoisEmsSystem {
  code: string;
  name: string;
  city: string;
  region: number;
}

export const ILLINOIS_EMS_SYSTEMS: IllinoisEmsSystem[] = [
  { code: "0121", name: "OSF Northern Region EMS System", city: "Rockford, IL", region: 1 },
  { code: "0139", name: "Javon Bea dba Rockford EMS System", city: "Rockford, IL", region: 1 },
  { code: "0165", name: "KishHealth EMS System", city: "DeKalb, IL", region: 1 },
  { code: "0175", name: "Swedish American Hospital", city: "Rockford, IL", region: 1 },
  { code: "0215", name: "Unity Point Health -- Trinity", city: "Rock Island, IL", region: 2 },
  { code: "0218", name: "Peoria Area EMS System (OSF St. Francis Medical)", city: "Peoria, IL", region: 2 },
  { code: "0219", name: "McDonough District Hospital", city: "Macomb, IL", region: 2 },
  { code: "0237", name: "McLean County Area EMS System (Carle Bromenn Medical Ctr.)", city: "Normal, IL", region: 2 },
  { code: "0242", name: "OSF St. Mary Medical Center", city: "Galesburg, IL", region: 2 },
  { code: "0253", name: "Genesis EMS System (Genesis Medical Center, Silvis and Aledo)", city: "Silvis, IL", region: 2 },
  { code: "0256", name: "Ottawa Regional EMS System (OSF St. Elizabeth Med Cntr)", city: "Ottawa, IL", region: 2 },
  { code: "0257", name: "OSF St. James-John W. Albrecht Med. Ctr.", city: "Pontiac, IL", region: 2 },
  { code: "0279", name: "Carle Health Proctor EMS System", city: "Peoria, IL", region: 2 },
  { code: "0316", name: "St. John's Hospital", city: "Springfield, IL", region: 3 },
  { code: "0320", name: "Quincy Area EMS System, Blessing Hospital", city: "Quincy, IL", region: 3 },
  { code: "0327", name: "Springfield Memorial Hospital", city: "Springfield, IL", region: 3 },
  { code: "0360", name: "Jersey Community Hospital EMS", city: "Jerseyville, IL", region: 3 },
  { code: "0369", name: "Illinois State Police", city: "Springfield, IL", region: 3 },
  { code: "0425", name: "Southwestern IL EMS System (Memorial Hospital)", city: "Belleville, IL", region: 4 },
  { code: "0432", name: "Anderson Hospital", city: "Maryville, IL", region: 4 },
  { code: "0451", name: "Alton Memorial Hospital", city: "Alton, IL", region: 4 },
  { code: "0473", name: "OSF Saint Anthony's Health Center", city: "Alton, IL", region: 4 },
  { code: "0481", name: "HSHS St. Elizabeths's Hospital", city: "O'Fallon, IL", region: 4 },
  { code: "0526", name: "Good Samaritan Regional EMS System (Good Samaritan Regional Health Center)", city: "Mt. Vernon, IL", region: 5 },
  { code: "0530", name: "Southern Illinois Regional EMS System, Memorial Hospital of Carbondale", city: "Carbondale, IL", region: 5 },
  { code: "0562", name: "Deaconess Illinois EMS System", city: "Marion, IL", region: 5 },
  { code: "0633", name: "Sarah Bush Lincoln Health Center", city: "Mattoon, IL", region: 6 },
  { code: "0644", name: "Carle Regional EMS Office", city: "Champaign, IL", region: 6 },
  { code: "0653", name: "Decatur Memorial Hospital", city: "Decatur, IL", region: 6 },
  { code: "0671", name: "East Central Illinois EMS System", city: "Urbana, IL", region: 6 },
  { code: "0704", name: "South Cook County EMS System, Ingalls Memorial Hospital", city: "Harvey, IL", region: 7 },
  { code: "0710", name: "Silver Cross Hospital", city: "New Lenox, IL", region: 7 },
  { code: "0712", name: "Prime St. Mary's Hospital", city: "Kankakee, IL", region: 7 },
  { code: "0729", name: "Advocate Christ Medical Center", city: "Oak Lawn, IL", region: 7 },
  { code: "0746", name: "Riverside Medical Center", city: "Bradley, IL", region: 7 },
  { code: "0777", name: "Morris Hospital", city: "Morris, IL", region: 7 },
  { code: "0805", name: "Loyola University Medical Center", city: "Maywood, IL", region: 8 },
  { code: "0828", name: "Advocate Good Samaritan Hospital", city: "Downers Grove, IL", region: 8 },
  { code: "0849", name: "Central DuPage EMS System, Central DuPage Hospital", city: "Winfield, IL", region: 8 },
  { code: "0859", name: "Edward Hospital EMS System, Edward Hospital EMS", city: "Naperville, IL", region: 8 },
  { code: "0906", name: "McHenery Western Lake County", city: "McHenry, IL", region: 9 },
  { code: "0907", name: "Northwest Community Hospital", city: "Arlington Heights, IL", region: 9 },
  { code: "0909", name: "Greater Elgin Area EMS System, Advocate Sherman Hospital", city: "Elgin, IL", region: 9 },
  { code: "0948", name: "Southern Fox EMS System, Delnor Community Hospital", city: "Geneva, IL", region: 9 },
  { code: "0961", name: "Prime St Joseph Hospital-Elgin", city: "Elgin, IL", region: 9 },
  { code: "0980", name: "Advocate Lutheran General", city: "Niles, IL", region: 9 },
  { code: "1002", name: "Endeavor Health System (Endeavor Highland Park Hosptial)", city: "Highland Park, IL", region: 10 },
  { code: "1011", name: "Prime Healthcare St. Francis Hospital", city: "Evanston, IL", region: 10 },
  { code: "1014", name: "Vista Health System, North Lake County EMS", city: "Waukegan IL", region: 10 },
  { code: "1072", name: "Advocate Condell Medical Center", city: "Libertyville, IL", region: 10 },
  { code: "1082", name: "Northwestern Medicine Lake Forest Hospital", city: "Lake Forest, IL", region: 10 },
  { code: "1103", name: "Chicago North EMS System (Illinois Masonic)", city: "Chicago, IL", region: 11 },
  { code: "1108", name: "Chicago Central EMS System (Northwestern Memorial)", city: "Chicago, IL", region: 11 },
  { code: "1113", name: "Chicago South EMS System (University of Chicago)", city: "Chicago, IL  ", region: 11 },
  { code: "1178", name: "Chicago West EMS System (Stroger Hospital)", city: "Chicago, IL", region: 11 },
  { code: "1275", name: "Deaconess Hospital", city: "Evansville, IN", region: 12 },
];
