import { register } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SUPPORTED_ASSESSMENT_YEARS = Object.freeze({
  'FY 2025-26': 'AY 2026-27',
  'FY 2024-25': 'AY 2025-26',
  'FY 2023-24': 'AY 2024-25',
});

const RULE_VERSION = 'indianTaxEngine.ts@frontend-v1';

register('./tax-engine-loader.mjs', import.meta.url);

function writeError(code, message, exitCode = 2) {
  process.stdout.write(JSON.stringify({ ok: false, code, message }));
  process.exit(exitCode);
}

async function readStdinUtf8() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  let req;
  try {
    const raw = await readStdinUtf8();
    if (!raw || !raw.trim()) {
      writeError('INVALID_ENGINE_INPUT', 'Adapter received empty stdin request.');
    }
    req = JSON.parse(raw);
  } catch {
    writeError('INVALID_ENGINE_INPUT', 'Adapter received malformed JSON input.');
  }

  const { enginePath, operation, financialYear, payload } = req ?? {};

  if (!enginePath || typeof enginePath !== 'string') {
    writeError('INVALID_ENGINE_INPUT', 'enginePath is required.');
  }
  const resolvedEnginePath = path.resolve(enginePath);
  if (!fs.existsSync(resolvedEnginePath)) {
    writeError('ENGINE_LOAD_FAILED', `Engine file does not exist at resolved path: ${resolvedEnginePath}`);
  }

  if (!financialYear || !Object.prototype.hasOwnProperty.call(SUPPORTED_ASSESSMENT_YEARS, financialYear)) {
    writeError(
      'UNSUPPORTED_FINANCIAL_YEAR',
      `Unsupported financialYear '${String(financialYear)}'. Supported values: ${Object.keys(SUPPORTED_ASSESSMENT_YEARS).join(', ')}.`
    );
  }

  if (!payload || typeof payload !== 'object') {
    writeError('INVALID_ENGINE_INPUT', 'Calculation payload object is required.');
  }

  let engine;
  try {
    engine = await import(pathToFileURL(resolvedEnginePath).href);
  } catch (err) {
    writeError('ENGINE_LOAD_FAILED', `Failed to load TypeScript tax engine: ${err?.message || 'unknown error'}`);
  }

  let result;
  try {
    switch (operation) {
      case 'INDIVIDUAL_COMPARISON': {
        const salary = payload.salary;
        const deductions = payload.deductions;
        if (!salary || !deductions) {
          writeError('INVALID_ENGINE_INPUT', 'INDIVIDUAL_COMPARISON requires salary and deductions.');
        }
        const salarySummary = engine.calculateSalarySummary(salary);
        const comparison = engine.calculateTaxComparison(
          financialYear,
          salary,
          deductions,
          Boolean(payload.isMetroCity),
          payload.preferredRegime === 'old' ? 'old' : 'new'
        );
        result = { salarySummary, comparison };
        break;
      }
      case 'GIG_SUMMARY': {
        const gig = payload.gig;
        const deductions = payload.deductions;
        if (!gig || !deductions) {
          writeError('INVALID_ENGINE_INPUT', 'GIG_SUMMARY requires gig and deductions.');
        }
        result = engine.calculateGigTaxSummary(
          financialYear,
          gig,
          deductions,
          payload.preferredRegime === 'old' ? 'old' : 'new'
        );
        break;
      }
      case 'CORPORATE_SUMMARY': {
        const corporate = payload.corporate;
        if (!corporate) {
          writeError('INVALID_ENGINE_INPUT', 'CORPORATE_SUMMARY requires corporate payload.');
        }
        result = engine.calculateCorporateTaxSummary(corporate);
        break;
      }
      default:
        writeError('INVALID_ENGINE_INPUT', `Unsupported engine operation '${String(operation)}'.`);
    }
  } catch (err) {
    writeError('ENGINE_EXECUTION_FAILED', `Rules engine execution failed: ${err?.message || 'unknown error'}`);
  }

  process.stdout.write(
    JSON.stringify({
      ok: true,
      metadata: {
        engine: 'INDIAN_TAX_ENGINE_TS_NODE',
        ruleVersion: RULE_VERSION,
        financialYear,
        assessmentYear: SUPPORTED_ASSESSMENT_YEARS[financialYear],
      },
      result,
    })
  );
}

main();
