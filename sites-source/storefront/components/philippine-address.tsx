'use client';

import {useEffect,useState} from 'react';

type Place={code:string;name:string};
type Region=Place&{provinces:Place[];independent:Place[]};
type City=Place&{barangays:[string,string,string?][]};
const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const cityName=(s:string)=>s.replace(/^City of /i,'').replace(/ City$/i,'');
async function readData(path:string,signal:AbortSignal){
 const response=await fetch('/ph-address/'+path,{signal});
 if(!response.ok)throw Error('Address lookup unavailable');
 return response.json();
}
export function PhilippineAddress(){
 const [manual,setManual]=useState(false);
 const [regions,setRegions]=useState<Region[]>([]);
 const [zips,setZips]=useState<Record<string,string>>({});
 const [region,setRegion]=useState('');
 const [area,setArea]=useState('');
 const [city,setCity]=useState('');
 const [barangay,setBarangay]=useState('');
 const [zip,setZip]=useState('');
 const [cities,setCities]=useState<City[]>([]);
 const [error,setError]=useState('');
 const regionInfo=regions.find(r=>r.code===region);
 const places=[...(regionInfo?.provinces??[]),...(regionInfo?.independent??[])].sort((a,b)=>a.name.localeCompare(b.name,'en'));
 const place=places.find(p=>p.code===area);
 const town=cities.find(c=>c.code===city);
 const district=town?.barangays.find(b=>b[0]===barangay);
 const province=regionInfo?.provinces.some(p=>p.code===area)?place?.name:'';
 const metro=regionInfo?.name==='National Capital Region (NCR)';
 const localityNames=town?[town.name,cityName(town.name),cityName(town.name)+' City'].map(normalize):[];
 const scopedZip=[province,metro?'Metro Manila':'',!province?place?.name:''].filter(Boolean)
  .flatMap(p=>localityNames.map(name=>zips[normalize(p!)+'|'+name])).find(Boolean);
 const metroDistrictZip=metro&&district&&[district[2],district[1]].filter(Boolean)
  .map(name=>zips['metromanila|'+normalize(name!)]).find(Boolean);
 const uniqueCityCodes=new Set(!province&&!metro?Object.entries(zips)
  .filter(([key])=>localityNames.includes(key.split('|')[1])).map(([,value])=>value):[]);
 const suggestedZip=metroDistrictZip||scopedZip||(uniqueCityCodes.size===1?[...uniqueCityCodes][0]:undefined);

 useEffect(()=>{
  const controller=new AbortController();
  void readData('index.json',controller.signal).then(data=>setRegions(data.regions)).catch(()=>{
   if(!controller.signal.aborted){setError('Address choices are unavailable. Enter your address manually.');setManual(true);}
  });
  void readData('zips.json',controller.signal).then(setZips).catch(()=>{});
  return ()=>controller.abort();
 },[]);
 useEffect(()=>{
  if(!area||manual)return;
  const controller=new AbortController();
  void readData('areas/'+area+'.json',controller.signal).then(data=>{
   setCities(data.cities);
   if(data.cities.length===1)setCity(data.cities[0].code);
  }).catch(()=>{
   if(!controller.signal.aborted){setError('Address choices are unavailable. Enter your address manually.');setManual(true);}
  });
  return ()=>controller.abort();
 },[area,manual]);
 useEffect(()=>{setZip(suggestedZip??'');},[city,suggestedZip,manual]);

 return <fieldset className="shipping-address">
 <legend>Delivery address</legend>
  {error&&<small role="status">{error}</small>}
  <label><span className="checkout-checkbox"><input type="checkbox" checked={manual} onChange={e=>setManual(e.target.checked)}/> Enter address manually</span></label>
  {manual?<div className="shipping-address-grid">
    <label>Province or Metro Manila<input name="province" maxLength={100} autoComplete="address-level1" required/></label>
    <label>City or municipality<input name="city" maxLength={100} autoComplete="address-level2" required/></label>
    <label>Barangay<input name="barangay" maxLength={100} autoComplete="address-level3" required/></label>
  </div>:<div className="shipping-address-grid">
    <label>Region<select value={region} required onChange={e=>{setRegion(e.target.value);setArea('');setCity('');setCities([]);setBarangay('');}}>
      <option value="">{regions.length?'Choose region':'Loading regions…'}</option>{regions.map(r=><option key={r.code} value={r.code}>{r.name==='MIMAROPA Region'?'Region IV-B (MIMAROPA)':r.name}</option>)}
    </select></label>
    <label>Province or independent city<select value={area} required disabled={!region} onChange={e=>{setArea(e.target.value);setCity('');setCities([]);setBarangay('');}}>
      <option value="">Choose area</option>{places.map(p=><option key={p.code} value={p.code}>{p.name}</option>)}
    </select></label>
    <label>City or municipality<select value={city} required disabled={!area} onChange={e=>{setCity(e.target.value);setBarangay('');}}>
      <option value="">{area&&!cities.length?'Loading places…':'Choose city or municipality'}</option>{cities.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}
    </select></label>
    <label>Barangay<select value={barangay} required disabled={!city} onChange={e=>setBarangay(e.target.value)}>
      <option value="">Choose barangay</option>{town?.barangays.map(([id,name,zone])=><option key={id} value={id}>{name}{zone?' · '+zone:''}</option>)}
    </select></label>
    <input type="hidden" name="region" value={regionInfo?.name??''}/><input type="hidden" name="province" value={province??''}/>
    <input type="hidden" name="city" value={town?.name??''}/><input type="hidden" name="barangay" value={district?.slice(1).join(' · ')??''}/>
  </div>}
  <label>Unit, house number, building and street<input name="street" autoComplete="address-line1" minLength={3} maxLength={220} required/></label>
  <label>ZIP code<input name="zip" autoComplete="postal-code" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={zip} onChange={e=>setZip(e.target.value)} required/></label>
  <small>{suggestedZip&&!manual?'Suggested from PHLPost. Confirm the ZIP for your delivery address.':'Enter the ZIP for your delivery address.'} Locations by the Philippine Statistics Authority.</small>
 </fieldset>;
}
