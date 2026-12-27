import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { admit, verifyChallenge } from "../server/intake.js";

test("the sixteenth attempt waits until the new window, other addresses remain independent", async () => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync("schema.sql", "utf8"));
  const db = {
    prepare(sql) {return {bind:(...args) => () => ({results:sqlite.prepare(sql).all(...args)})};},
    batch(queries) {return queries.map(run=>run());}
  };
  for(let i=0;i<15;i++) assert.equal(await admit(db,"192.0.2.1",0),0);
  assert.equal(await admit(db,"192.0.2.1",590000),10);
  assert.equal(await admit(db,"192.0.2.2",590000),0);
  assert.equal(await admit(db,"192.0.2.1",600000),0);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM intake_limits").get().n,1);
  sqlite.close();
});

test("Turnstile is optional until configured, then checks action, hostname and result", async () => {
  const env = {TURNSTILE_SITE_KEY:"test", TURNSTILE_SECRET_KEY:"test"};
  const host = "example.org";
  assert.equal(await verifyChallenge({},null,host),true);
  assert.equal(await verifyChallenge(env,null,host),false);
  for (const [hostname,action,success,expected] of [
    [host,"industry",true,true],["other.example.org","industry",true,false],
    [host,"other",true,false],[host,"industry",false,false]
  ]) {
    const mock = async () => Response.json({hostname,action,success});
    assert.equal(await verifyChallenge(env,"token",host,mock),expected);
  }
});
