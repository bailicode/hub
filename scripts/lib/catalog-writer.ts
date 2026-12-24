import fs from 'node:fs'
import path from 'node:path'
import {
  validateCatalog,
  type RepoCatalog,
  type ValidationResult,
} from '../../src/shared/schema'

export function buildValidationHints(errors: string[]): string[] {
  const hints: string[] = []
  if (errors.some((e) => e.includes('duplicate GitHub repo'))) {
    hints.push(
      'Hint: Duplicate GitHub repo detected. Add the duplicate folder to config/ignore.json (with duplicateOf) or fix the repo mapping in config/overrides.json.',
    )
  }
  return hints
}

export function writeCatalogValidated(
  outputPath: string,
  catalog: RepoCatalog,
  allowedCategories: ReadonlySet<string>,
  ignoredFolders: ReadonlySet<string>,
): ValidationResult {
  const validation = validateCatalog(catalog, allowedCategories, ignoredFolders)
  if (!validation.valid) {
    return validation
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8')
  return validation
}
