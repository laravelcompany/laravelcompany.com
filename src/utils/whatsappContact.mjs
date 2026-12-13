export function whatsappContactConfig(env) {
  return { visible: env.PUBLIC_WHATSAPP_VISITOR_CHAT === 'true' || env.DEV === true };
}
