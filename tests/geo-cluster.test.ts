import assert from "node:assert/strict";
import { haversineDistance } from "../src/lib/geo/distance";
import { maskProfanity, containsProfanity } from "../src/lib/utils/profanity";

function runTests() {
  console.log("Running geo-clustering & utility unit tests...");

  // 1. Same point => 0 meters
  const d0 = haversineDistance(21.1458, 79.0882, 21.1458, 79.0882);
  assert.equal(d0, 0, "Identical coordinates should have 0m distance");

  // 2. Sitabuldi Square to Sitabuldi Main Road (~90m, within 150m cluster radius)
  const dNear = haversineDistance(21.1458, 79.0882, 21.1462, 79.0890);
  assert.ok(dNear > 50 && dNear < 150, `Expected 50-150m, got ${dNear.toFixed(1)}m`);

  // 3. Sitabuldi to Dharampeth (~2km, outside 150m cluster radius)
  const dFar = haversineDistance(21.1458, 79.0882, 21.1397, 79.0696);
  assert.ok(dFar > 1500 && dFar < 2500, `Expected 1500-2500m, got ${dFar.toFixed(1)}m`);

  // 4. 14-day window boundary check
  const now = Date.now();
  const thirteenDaysAgo = new Date(now - 13 * 24 * 60 * 60 * 1000);
  const fifteenDaysAgo = new Date(now - 15 * 24 * 60 * 60 * 1000);
  const cutoff = new Date(now - 14 * 24 * 60 * 60 * 1000);
  assert.ok(thirteenDaysAgo >= cutoff, "13 days ago should be within 14-day window");
  assert.ok(fifteenDaysAgo < cutoff, "15 days ago should be outside 14-day window");

  // 5. Profanity detection & masking (English, Hindi, Marathi)
  assert.equal(containsProfanity("Ye saala road kharab hai"), true);
  assert.equal(containsProfanity("This is shit infrastructure"), true);
  assert.equal(containsProfanity("Zhavnya lok kahi karat nahi"), true);
  assert.equal(containsProfanity("Please fix the pothole near Sitabuldi"), false);

  const masked = maskProfanity("Ye saala road ban chuka hai");
  assert.ok(masked.includes("s****"), `Expected masked profanity, got: ${masked}`);
  assert.ok(!masked.includes("saala"), "Original profanity should be masked");

  console.log("✅ All geo-clustering & utility unit tests passed!");
}

runTests();
