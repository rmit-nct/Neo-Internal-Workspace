import { randomInt, randomUUID } from "node:crypto";
import { connect, live } from "../database.mjs";

// Test process only. Exercise real HTTP handlers and SQL against isolated PGlite.
export async function prepareAuthFixture() {
  if (live || process.env.DATABASE_URL) throw Error("Disposable PGlite required.");
  const { sql, close } = await connect();
  const users = {};
  const tokens = new Map();
  const codes = new Map();
  const refresh = new Map();
  const roles = [["admin", "admin", null]];
  for (const dept of ["tech","hr","marcom"])
    for (const role of ["manager","member"]) roles.push([dept+"-"+role, role, dept]);
  roles.push(["expired","member","hr"], ["revoked","member","hr"], ["inactive","member","hr"]);
  try {
    await sql("CREATE SCHEMA IF NOT EXISTS auth");
    await sql("CREATE TABLE IF NOT EXISTS auth.sessions(id uuid PRIMARY KEY, user_id uuid, created_at timestamptz, not_after timestamptz)");
    for (const [name,role,dept] of roles) {
      const id = randomUUID(), session = randomUUID();
      const email = "s" + randomInt(1000000,10000000) + "@rmit.edu.vn";
      await sql("INSERT INTO niw_private.app_user(email,role,department_id,auth_user_id,active) VALUES($1,$2,$3,$4,$5)",[email,role,dept,id,name!=="inactive"]);
      if (name!=="revoked") await sql("INSERT INTO auth.sessions VALUES($1,$2,$3,NULL)",[session,id,new Date(Date.now()-(name==="expired"?73:1)*3600000)]);
      const token = "fixture."+Buffer.from(JSON.stringify({sub:id,session_id:session,exp:Math.floor(Date.now()/1000)+3600})).toString("base64url")+".test";
      users[name] = {id,email,token};
      tokens.set(token,users[name]);
    }
  } finally {await close();}
  process.env.SUPABASE_URL = "https://auth-fixture.invalid";
  process.env.SUPABASE_PUBLISHABLE_KEY = "test-only";
  process.env.TURNSTILE_SECRET_KEY = "fixture-only";
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (String(url) === "https://challenges.cloudflare.com/turnstile/v0/siteverify")
      return Response.json({ success: options.body.get("response") === "fixture-proof", action: "registration" });
    if (new URL(url).origin !== process.env.SUPABASE_URL) return original(url,options);
    const route = new URL(url).pathname.split("/").at(-1);
    const body = options.body && JSON.parse(options.body);
    const bearer = options.headers.Authorization?.slice(7);
    const user = tokens.get(bearer);
    if (route==="user" && user) return Response.json({id:user.id,email:user.email});
    if (route==="otp" && body.create_user===false) {
      codes.set(body.email,String(randomInt(100000,1000000)));
      return Response.json({});
    }
    if (route==="verify" && codes.has(body.email) && codes.get(body.email)===body.token) {
      codes.delete(body.email);
      const account = Object.values(users).find(u=>u.email===body.email);
      const key = randomUUID();
      refresh.set(key,account.token);
      return Response.json({access_token:account.token,refresh_token:key});
    }
    if (route==="token" && refresh.has(body.refresh_token))
      return Response.json({access_token:refresh.get(body.refresh_token),refresh_token:body.refresh_token});
    if (route==="logout" && user) { tokens.delete(bearer); return new Response(null,{status:204}); }
    return Response.json({}, {status:401});
  };
  return { users, codes, refreshFor: email => [...refresh].find(([key,token])=>tokens.get(token)?.email===email)?.[0], as: name=>({cookie:"niw_access="+users[name].token}) };
}
