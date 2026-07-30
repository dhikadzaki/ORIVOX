export type ExtensionCapability =
  | 'read_session_summary'
  | 'read_session_bindings'
  | 'read_stream_summary'
  | 'read_governance_summary'
  | 'read_report_summary'
  | 'read_observability_summary'
  | 'produce_safe_annotation'
  | 'produce_safe_validation'
  | 'produce_safe_recommendation'
  | 'produce_safe_warning';

export const EXTENSION_CAPABILITIES = Object.freeze([
  'read_session_summary',
  'read_session_bindings',
  'read_stream_summary',
  'read_governance_summary',
  'read_report_summary',
  'read_observability_summary',
  'produce_safe_annotation',
  'produce_safe_validation',
  'produce_safe_recommendation',
  'produce_safe_warning',
] as const satisfies readonly ExtensionCapability[]);

export const FORBIDDEN_EXTENSION_CAPABILITIES = Object.freeze([
  'call_provider',
  'call_exporter',
  'read_raw_prompt',
  'read_raw_provider_response',
  'read_chain_of_thought',
  'write_session_state_directly',
  'control_orchestrator',
  'retry_execution',
  'trigger_fallback',
  'switch_provider',
  'install_package',
  'execute_shell',
  'access_network',
  'access_filesystem',
  'invoke_extension',
  'bypass_governance',
] as const);

export const isExtensionCapability = (value: unknown): value is ExtensionCapability =>
  typeof value === 'string' && EXTENSION_CAPABILITIES.includes(value as ExtensionCapability);
