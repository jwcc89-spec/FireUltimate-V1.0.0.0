export interface FieldRuleCondition {
  field: string;
  anyOf: string[];
}

export interface FieldRuleThen {
  require?: string[];
  hide?: string[];
  show?: string[];
  requireProcedures?: string[];
  requireMedications?: string[];
}

export interface FieldRule {
  id: string;
  name: string;
  enabled: boolean;
  when: FieldRuleCondition[];
  then: FieldRuleThen;
}

export interface FieldRuleResult {
  require: Set<string>;
  hide: Set<string>;
  show: Set<string>;
  requireProcedures: string[];
  requireMedications: string[];
}

export interface DepartmentLockMiss {
  kind: "field" | "procedure" | "medication";
  key: string;
  label: string;
}

export function conditionMet(
  condition: FieldRuleCondition | undefined,
  valueOf: (fieldId: string) => string[],
  normalize?: (value: string) => string,
): boolean;

export function ruleFires(
  rule: FieldRule | undefined,
  valueOf: (fieldId: string) => string[],
  normalize?: (value: string) => string,
): boolean;

export function evaluateFieldRules(
  rules: FieldRule[] | unknown,
  valueOf: (fieldId: string) => string[],
  normalize?: (value: string) => string,
): FieldRuleResult;

export function cleanFieldRules(raw: unknown): FieldRule[];

export function emsRulesFromSettings(settings: unknown): FieldRule[];

export function nerisRulesFromLayout(layout: unknown, setupRequiredIds?: Iterable<string>): FieldRule[];

export function emsValueOf(payload: unknown): (key: string) => string[];

export function emsDepartmentLockMissing(payload: unknown, settings: unknown): DepartmentLockMiss[];
