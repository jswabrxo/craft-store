import {requireOne} from './write-guards';
// This configuration is public and is included in the static browser bundle.
import publicConfig from './supabase-public-config.json';

export const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || publicConfig.url;
export const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || publicConfig.publishableKey;
export async function api(path: string, init: RequestInit = {}, token?: string, onResponse?: (headers: Headers) => void) {
  if (!projectUrl || !publishableKey) throw new Error('Store connection is not configured.');
  const response = await fetch(projectUrl + path, { ...init, cache: 'no-store', headers: { apikey: publishableKey, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers } });
  const data = init.method==='HEAD'?null:await response.json().catch(() => null);
  if(response.status===416)throw new RangeError('Page no longer available.');
  if (!response.ok) throw new Error(data?.msg || data?.message || data?.error_description || 'Request failed. Please try again.');
  onResponse?.(response.headers);
  return data;
}
export const rpc = (name: string, args: object) => api('/rest/v1/rpc/' + name, {method:'POST', body:JSON.stringify(args)});

export async function writeOne<T=unknown>(table:string,filter:string,token:string,values?:object):Promise<T>{
  const rows=await api('/rest/v1/'+table+'?'+filter,{
    method:values===undefined?'DELETE':'PATCH',
    headers:{Prefer:'return=representation'},
    body:values===undefined?undefined:JSON.stringify(values),
  },token);
  return requireOne<T>(rows);
}
