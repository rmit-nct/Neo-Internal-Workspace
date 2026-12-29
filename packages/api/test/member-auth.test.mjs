import { after, test } from "node:test";
import assert from "node:assert/strict";
import { request, fixture, as, cleanup } from "./helpers.mjs";

const post = (path, body, headers={}) => request("POST","/auth/"+path,JSON.stringify(body),{"content-type":"application/json",...headers});
after(cleanup);

test("OTP only for provisioned active users, verified session and logout", async () => {
  const { email } = fixture.users.admin;
  for (const address of ["s0000000@rmit.edu.vn",fixture.users.inactive.email]) {
    assert.equal((await post("otp",{email:address})).statusCode,202);
    assert.equal(fixture.codes.has(address),false);
    assert.equal((await post("verify",{email:address,code:"123456"})).statusCode,401);
  }
  assert.equal((await post("otp",{email})).statusCode,202);
  assert.equal((await post("verify",{email,code:"000000"})).statusCode,401);
  const r = await post("verify",{email,code:fixture.codes.get(email)});
  assert.equal(r.statusCode,200);
  assert.equal(r.json().role,"admin");
  const headers = {cookie:r.headers["set-cookie"].map(c=>c.split(";")[0]).join("; ")};
  assert.equal((await request("GET","/staff/me",null,headers)).statusCode,200);
  assert.equal((await post("logout",{},headers)).statusCode,204);
  assert.equal((await request("GET","/staff/me",null,headers)).statusCode,401);
});
test("server rejects sessions beyond 72 hours, missing provider rows and inactive accounts",async()=>{
  for(const who of ["expired","revoked","inactive"])
    assert.equal((await request("GET","/staff/me",null,as(who))).statusCode,401);
});

test("refresh keeps the original session deadline", async () => {
  for (const [who, expected] of [["hr-manager",200],["expired",401]]) {
    const {email,token}=fixture.users[who];
    await post("otp",{email});
    const code=fixture.codes.get(email);
    const verified=await post("verify",{email,code});
    assert.equal(verified.statusCode,expected);
    const parts=token.split(".");
    const claims=JSON.parse(Buffer.from(parts[1],"base64url"));
    parts[1]=Buffer.from(JSON.stringify({...claims,exp:1})).toString("base64url");
    const cookie="niw_access="+parts.join(".")+"; niw_refresh="+fixture.refreshFor(email);
    assert.equal((await request("GET","/staff/me",null,{cookie})).statusCode,expected);
  }
});
