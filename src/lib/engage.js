// true when a Supabase RPC has not been created yet -> UI hides the feature instead of erroring
export const missingRpc=e=>!!e&&(e.code==='PGRST202'||e.code==='42883'||/could not find the function|does not exist|schema cache/i.test(e.message||''));
export const buzz=(k='light')=>{try{window.Telegram?.WebApp?.HapticFeedback?.impactOccurred(k)}catch{}};
