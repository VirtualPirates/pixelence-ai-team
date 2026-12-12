# Pixelence AI Team

WhatsApp jaisa app jisme 17 AI bots hain. Har bot ka apna brain hai, jo roz raat 1:30 se 3:30 AM ke beech chats se apne aap update hota hai. AI model Groq par chalta hai (open-source Llama), Claude se iska koi lena dena nahi.

## Live kaise karein (laptop par, ek baar)

1. Free Groq API key banao: https://console.groq.com/keys
2. Is folder mein terminal kholo aur chalao:

```
npm install
npx netlify login
npx netlify link        # list mein se "pixelence-ai-team" chuno
npx netlify env:set APP_PASSWORD "lotus-rocket-1439"
npx netlify env:set LLM_API_KEY "yahan-apni-groq-key"
npx netlify deploy --build --prod
```

3. App kholo: https://pixelence-ai-team.netlify.app
   Password: lotus-rocket-1439 (APP_PASSWORD badal kar apna bhi rakh sakte ho)

## Phone aur laptop par install

- Android (Chrome): site kholo, menu (3 dots) > "Add to Home screen" / "Install app"
- iPhone (Safari): Share > "Add to Home Screen"
- Laptop (Chrome/Edge): address bar mein install icon dabao

Chats aur brains server par save hote hain, isliye phone aur laptop par same dikhenge.

## Settings (environment variables)

| Variable | Kya hai |
|---|---|
| APP_PASSWORD | App ka password (zaroori) |
| LLM_API_KEY | Groq ya kisi bhi OpenAI-compatible API ki key (zaroori) |
| LLM_MODEL | Model ka naam. Default: llama-3.3-70b-versatile |
| LLM_BASE_URL | API ka address. Default: https://api.groq.com/openai/v1 |

Model badalna ho (jaise OpenRouter par Qwen ya DeepSeek), sirf LLM_BASE_URL, LLM_MODEL aur LLM_API_KEY badlo aur dobara deploy karo.

## Brain kaise kaam karta hai

- Har bot ka brain ek note hai: founder ki pasand, clients, kya achha chala, galtiyan, zaroori facts.
- Har reply se pehle bot apna brain padhta hai.
- Roz raat `brain-nightly` job nayi chats padh kar har bot ka brain update karta hai (HR ke banaye bots ka bhi).
- Chat ke upar brain icon dabake brain dekh sakte ho, khud edit kar sakte ho, ya "Abhi seekho" dabake turant update kar sakte ho.

## Files

- `public/index.html`: poora app (UI)
- `netlify/functions/ask.mts`: bot se baat (brain jodke AI ko bhejta hai)
- `netlify/functions/state.mts`: chats aur settings save/load
- `netlify/functions/brain.mts`: brain dekhna, edit karna, abhi seekhna
- `netlify/functions/brain-nightly.mts`: roz raat brain update
- `netlify/lib/`: common code (storage, AI call, brain logic)
