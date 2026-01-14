/**
 * K6 Load Test for MSSQL HR Portal - SLOW/COMPLEX Queries Only
 * Mirrored from Oracle HR Portal load-test.js for consistent overhead reporting
 *
 * This generates SLOW database span traces under stress:
 * - Complex aggregations (GROUP BY, COUNT, AVG, SUM, MIN, MAX, STDDEV)
 * - Multi-table JOINs (4-6 tables)
 * - Subqueries and correlated subqueries
 * - Date calculations and CASE statements
 * - Geographic aggregations and nested calculations
 *
 * NOTE: Fast queries removed - only slow queries for APM visibility
 * NOTE: Each virtual user (VU) executes ONE random query per iteration
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics - Mirrored from Oracle script
const errorRate = new Rate('errors');
const mssqlQueryDuration = new Trend('mssql_combined_query_duration');

// Configuration
// Changed BASE_URL to localhost for direct VM execution
const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const TEST_INTENSITY = __ENV.TEST_INTENSITY || 'medium';

// Intensity configuration profiles - Exactly mirrored from Oracle script
const intensityProfiles = {
  low: {
    stages: [
      { duration: '1m', target: 5 },    // Warm up to 5 VUs
      { duration: '2m', target: 15 },   // Ramp up to 15 VUs
      { duration: '3m', target: 30 },   // Increase to 30 VUs
      { duration: '3m', target: 40 },   // Peak load at 40 VUs
      { duration: '2m', target: 50 },   // Maximum at 50 VUs
      { duration: '2m', target: 30 },   // Step down
      { duration: '1m', target: 0 },    // Cool down
    ],
    thinkTime: { min: 1, max: 2 },
    thresholds: {
      'http_req_duration': ['p(95)<2000', 'p(99)<3000'],
      'http_req_failed': ['rate<0.01'],
      'errors': ['rate<0.01'],
    },
  },
  medium: {
    stages: [
      { duration: '1m', target: 10 },   // Warm up to 10 VUs
      { duration: '2m', target: 30 },   // Ramp up to 30 VUs
      { duration: '4m', target: 60 },   // Increase to 60 VUs
      { duration: '4m', target: 80 },   // Peak load at 80 VUs
      { duration: '2m', target: 100 },  // Maximum at 100 VUs
      { duration: '2m', target: 60 },   // Step down
      { duration: '1m', target: 0 },    // Cool down
    ],
    thinkTime: { min: 0.5, max: 1 },
    thresholds: {
      'http_req_duration': ['p(95)<2500', 'p(99)<3500'],
      'http_req_failed': ['rate<0.03'],
      'errors': ['rate<0.03'],
    },
  },
  high: {
    stages: [
      { duration: '1m', target: 20 },   // Warm up to 20 VUs
      { duration: '3m', target: 60 },   // Ramp up to 60 VUs
      { duration: '5m', target: 120 },  // Increase to 120 VUs
      { duration: '5m', target: 160 },  // Peak load at 160 VUs
      { duration: '3m', target: 200 },  // Maximum at 200 VUs
      { duration: '2m', target: 120 },  // Step down
      { duration: '1m', target: 0 },    // Cool down
    ],
    thinkTime: { min: 0.2, max: 0.5 },
    thresholds: {
      'http_req_duration': ['p(95)<3000', 'p(99)<4500'],
      'http_req_failed': ['rate<0.05'],
      'errors': ['rate<0.05'],
    },
  },
  stress: {
    stages: [
      { duration: '2m', target: 30 },   // Warm up to 30 VUs
      { duration: '3m', target: 100 },  // Ramp up to 100 VUs
      { duration: '5m', target: 180 },  // Increase to 180 VUs
      { duration: '5m', target: 240 },  // Peak load at 240 VUs
      { duration: '3m', target: 300 },  // Maximum stress at 300 VUs
      { duration: '2m', target: 180 },  // Step down
      { duration: '1m', target: 0 },    // Cool down
    ],
    thinkTime: { min: 0.1, max: 0.3 },
    thresholds: {
      'http_req_duration': ['p(95)<5000', 'p(99)<8000'],
      'http_req_failed': ['rate<0.15'],  // Allow up to 15% failure at peak stress
      'errors': ['rate<0.15'],           // Realistic stress testing
    },
  },
  max: {
    stages: [
      { duration: '2m', target: 40 },   // Warm up to 40 VUs
      { duration: '3m', target: 120 },  // Ramp up to 120 VUs
      { duration: '6m', target: 240 },  // Increase to 240 VUs
      { duration: '6m', target: 320 },  // Peak load at 320 VUs
      { duration: '3m', target: 400 },  // Maximum at 400 VUs (DB capacity)
      { duration: '2m', target: 240 },  // Step down
      { duration: '1m', target: 0 },    // Cool down
    ],
    thinkTime: { min: 0.05, max: 0.2 },
    thresholds: {
      'http_req_duration': ['p(95)<8000', 'p(99)<12000'],
      'http_req_failed': ['rate<0.30'],  // Allow up to 30% failure at capacity limit
      'errors': ['rate<0.30'],           // Finding breaking point of DB
    },
  },
};

// Get current profile
const profile = intensityProfiles[TEST_INTENSITY] || intensityProfiles.medium;

// Build options based on profile
export const options = {
  scenarios: {
    hr_portal_test: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: profile.stages,
      gracefulRampDown: '30s',
    },
  },
  thresholds: profile.thresholds,
  timeout: '120s',
};

export default function() {
  const scenario = Math.random();
  let endpoint;

  // Distribution mapped to simulate the complex query load found in the Oracle script
  if (scenario < 0.07) endpoint = '/combined';
  else if (scenario < 0.14) endpoint = '/combined1';
  else if (scenario < 0.21) endpoint = '/combined2';
  else if (scenario < 0.28) endpoint = '/combined3';
  else if (scenario < 0.35) endpoint = '/combined4';
  else if (scenario < 0.42) endpoint = '/combined5';
  else if (scenario < 0.49) endpoint = '/combined6';
  else if (scenario < 0.56) endpoint = '/combined7';
  else if (scenario < 0.63) endpoint = '/combined8';
  else if (scenario < 0.70) endpoint = '/combined9';
  else if (scenario < 0.77) endpoint = '/combined10';
  else if (scenario < 0.84) endpoint = '/combined11';
  else if (scenario < 0.91) endpoint = '/combined12';
  else if (scenario < 0.96) endpoint = '/combined13';
  else endpoint = '/combined14';

  const res = http.get(`${BASE_URL}${endpoint}`);
  
  // Track custom duration metric
  mssqlQueryDuration.add(res.timings.duration);
  
  // Track success/failure rate for final report
  const success = check(res, {
    'status was 200': (r) => r.status === 200,
  });

  if (!success) {
    errorRate.add(1);
  } else {
    errorRate.add(0);
  }

  // Random sleep based on thinkTime intensity profile
  const thinkTime = profile.thinkTime;
  sleep(Math.random() * (thinkTime.max - thinkTime.min) + thinkTime.min);
}

/**
 * Custom Summary Report - Mirrored exactly from Oracle results doc structure
 */
export function handleSummary(data) {
  const metrics = data.metrics;

  // Calculate key statistics
  const totalRequests = metrics.http_reqs.values.count;
  const failedRequests = Math.round(metrics.http_req_failed.values.rate * totalRequests);
  const successRate = ((totalRequests - failedRequests) / totalRequests * 100).toFixed(2);
  const avgDuration = (metrics.http_req_duration.values.avg / 1000).toFixed(2);
  const p95Duration = (metrics.http_req_duration.values['p(95)'] / 1000).toFixed(2);
  // p(99) - use p(90) as fallback if p(99) not available
  const p99Value = metrics.http_req_duration.values['p(99)'] || metrics.http_req_duration.values['p(90)'];
  const p99Duration = p99Value ? (p99Value / 1000).toFixed(2) : 'N/A';
  const reqPerSec = metrics.http_reqs.values.rate.toFixed(2);
  const testDuration = (data.state.testRunDurationMs / 1000 / 60).toFixed(1);
  const maxVUs = metrics.vus_max.values.max;
  const totalIterations = metrics.iterations.values.count;

  // Calculate checks pass rate
  const checksRate = (metrics.checks.values.rate * 100).toFixed(2);
  const checksPassed = metrics.checks.values.passes;
  const checksFailed = metrics.checks.values.fails;

  console.log('');
  console.log('╔════════════════════════════════════════════════════════════════════════════╗');
  console.log('║                    📊 MSSQL K6 LOAD TEST RESULTS SUMMARY                   ║');
  console.log('╚════════════════════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`🎯 Test Configuration:`);
  console.log(`   Intensity Level: ${TEST_INTENSITY.toUpperCase()}`);
  console.log(`   Test Duration:   ${testDuration} minutes`);
  console.log(`   Max Virtual Users: ${maxVUs}`);
  console.log('');
  console.log('═'.repeat(80));
  console.log('');
  console.log(`📈 PERFORMANCE METRICS:`);
  console.log('');
  console.log(`   Total Requests:      ${totalRequests.toLocaleString()}`);
  console.log(`   Requests/Second:     ${reqPerSec}/s`);
  console.log(`   Total Iterations:    ${totalIterations.toLocaleString()}`);
  console.log('');
  console.log(`   ✅ Successful:        ${(totalRequests - failedRequests).toLocaleString()} (${successRate}%)`);
  console.log(`   ❌ Failed:            ${failedRequests.toLocaleString()} (${(100 - successRate).toFixed(2)}%)`);
  console.log('');
  console.log('═'.repeat(80));
  console.log('');
  console.log(`⏱️  RESPONSE TIME METRICS:`);
  console.log('');
  console.log(`   Average Response:    ${avgDuration}s`);
  console.log(`   Median Response:     ${(metrics.http_req_duration.values.med / 1000).toFixed(2)}s`);
  console.log(`   p(95):               ${p95Duration}s`);
  console.log(`   p(99):               ${p99Duration}s`);
  console.log(`   Min Response:        ${(metrics.http_req_duration.values.min / 1000).toFixed(2)}s`);
  console.log(`   Max Response:        ${(metrics.http_req_duration.values.max / 1000).toFixed(2)}s`);
  console.log('');

  // Performance verdict
  const p95Threshold = profile.thresholds['http_req_duration'][0].match(/\d+/)[0];
  const p95Value = metrics.http_req_duration.values['p(95)'] || 0;
  const p95Pass = p95Value < p95Threshold;

  console.log('═'.repeat(80));
  console.log('');
  console.log(`🎯 TEST CHECKS (Validation Tests):`);
  console.log('');
  console.log(`   Total Checks:        ${checksPassed + checksFailed}`);
  console.log(`   ✅ Passed:            ${checksPassed} (${checksRate}%)`);
  console.log(`   ❌ Failed:            ${checksFailed} (${(100 - checksRate).toFixed(2)}%)`);
  console.log('');
  console.log('═'.repeat(80));
  console.log('');
  console.log(`🎭 OVERALL TEST RESULT:`);
  console.log('');

  // Safely check thresholds
  const durationThreshold = metrics.http_req_duration.thresholds && metrics.http_req_duration.thresholds[`p(95)<${p95Threshold}`];
  const failedThresholdKey = profile.thresholds['http_req_failed'][0];
  const errorsThresholdKey = profile.thresholds['errors'][0];
  const failedThreshold = metrics.http_req_failed.thresholds && metrics.http_req_failed.thresholds[failedThresholdKey];
  const errorsThreshold = metrics.errors.thresholds && metrics.errors.thresholds[errorsThresholdKey];

  const allThresholdsPassed =
    (durationThreshold ? durationThreshold.ok : false) &&
    (failedThreshold ? failedThreshold.ok : false) &&
    (errorsThreshold ? errorsThreshold.ok : false);

  // Get actual error threshold from profile
  const errorThresholdMatch = profile.thresholds['http_req_failed'][0].match(/rate<([0-9.]+)/);
  const errorThresholdPct = errorThresholdMatch ? (parseFloat(errorThresholdMatch[1]) * 100).toFixed(0) : '5';

  if (allThresholdsPassed) {
    console.log(`   🎉 SUCCESS! All performance thresholds met.`);
  } else {
    console.log(`   ⚠️  THRESHOLDS NOT MET - System under stress`);
    console.log('');
    console.log(`   Threshold Status:`);
    console.log(`   - Response Time (p95 < ${p95Threshold/1000}s):  ${p95Pass ? '✅ PASS' : '❌ FAIL'} (actual: ${p95Duration}s)`);
    console.log(`   - Error Rate (< ${errorThresholdPct}%):          ${failedThreshold && failedThreshold.ok ? '✅ PASS' : '❌ FAIL'} (actual: ${(100 - successRate).toFixed(2)}%)`);
    console.log(`   - Check Success:               ${parseFloat(checksRate) >= 95 ? '✅ PASS' : '❌ FAIL'} (actual: ${checksRate}%)`);
  }

  console.log('');
  console.log('═'.repeat(80));
  console.log('');
  console.log(`💡 RECOMMENDATIONS:`);
  console.log('');

  if (parseFloat(successRate) < 90) {
    console.log(`   ⚠️  High failure rate detected (${(100 - successRate).toFixed(2)}%):`);
    console.log(`      • Consider increasing database connection pool size`);
    console.log(`      • Check application and database logs for errors`);
    console.log(`      • May need to scale resources or optimize queries`);
  } else if (parseFloat(p95Duration) > p95Threshold / 1000) {
    console.log(`   ⚠️  Response times exceed threshold:`);
    console.log(`      • Review slow queries in application logs`);
    console.log(`      • Consider adding database indexes`);
    console.log(`      • Check for resource bottlenecks (CPU/Memory)`);
  } else {
    console.log(`   ✅ System performing well at ${TEST_INTENSITY.toUpperCase()} intensity!`);
    console.log(`      • Success rate: ${successRate}%`);
    console.log(`      • Response times within acceptable range`);
    console.log(`      • Consider testing higher intensity if needed`);
  }

  console.log('');
  console.log('═'.repeat(80));
  console.log('');
  console.log(`📋 COMPLEX/COMBINED QUERY OPERATIONS TESTED:`);
  console.log('');
  console.log(`   ✓ Combined Query 0 (multi-table JOINs & aggregations) - ~7%`);
  console.log(`   ✓ Combined Query 1 (complex subqueries & GROUP BY) - ~7%`);
  console.log(`   ✓ Combined Query 2 (window functions & rankings) - ~7%`);
  console.log(`   ✓ Combined Query 3 (date calculations & CASE) - ~7%`);
  console.log(`   ✓ Combined Query 4 (geographic aggregations) - ~7%`);
  console.log(`   ✓ Combined Query 5 (nested aggregations) - ~7%`);
  console.log(`   ✓ Combined Query 6 (correlated subqueries) - ~7%`);
  console.log(`   ✓ Combined Query 7 (cross-table analysis) - ~7%`);
  console.log(`   ✓ Combined Query 8 (performance metrics) - ~7%`);
  console.log(`   ✓ Combined Query 9 (statistical calculations) - ~7%`);
  console.log(`   ✓ Combined Query 10 (hierarchical data) - ~7%`);
  console.log(`   ✓ Combined Query 11 (trend analysis) - ~7%`);
  console.log(`   ✓ Combined Query 12 (comparative reports) - ~7%`);
  console.log(`   ✓ Combined Query 13 (resource utilization) - ~7%`);
  console.log(`   ✓ Combined Query 14 (capacity planning) - ~7%`);
  console.log('');
  console.log(`   ℹ️  Note: Fast queries removed - only slow/complex queries tested`);
  console.log(`   ℹ️  Note: Each VU executes ONE random combined query per iteration`);
  console.log(`   📊 Total: 15 different COMPLEX query patterns for APM visibility`);
  console.log('');
  console.log('╚════════════════════════════════════════════════════════════════════════════╝');
  console.log('');

  // Return empty object to suppress default JSON output
  return {
    'stdout': '', // This suppresses the verbose JSON output
  };
}