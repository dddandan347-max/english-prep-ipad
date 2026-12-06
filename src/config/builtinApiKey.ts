/**
 * 内置 API Key —— 让电脑和 iPad 都免手填。
 *
 * 为什么需要内置：浏览器的存储是按设备隔离的，电脑上填好的 Key 推不到 iPad，
 * iPad 得自己再填一遍。内置一份默认值，两边打开就能用。
 *
 * ⚠️ 这个值会被打包进 `dist/assets/*.js`，是**明文**，任何人拿到这个构建产物都能读出来。
 * 使用前提：本站只在本机 `127.0.0.1` 与自有 tailscale 内网使用，不发布到公网、
 * 不把 dist 或安装包分享给别人。若哪天要放公网，把下面的值改成空字符串重新 build 即可
 * —— 本机已经在设置里填过的 Key 存在 IndexedDB，不受影响。
 *
 * 换 Key 的正确姿势：只改下面这一个常量，重新 build。已安装的设备（含 iPad）
 * 下次打开会自动换成新值，不用手动再填。
 */

export const BUILTIN_API_KEY = 'sk-944d82daeb034c3395eba38c545f3bed';

/** 设备上记录的「上次由内置写入的值」，用来区分「内置给的」和「用户自己填的」 */
export interface BuiltinKeyState {
  deepseekApiKey?: string;
  builtinKeyApplied?: string;
}

/**
 * 判断某台设备是否需要改用内置 Key。
 *
 * 三种情况要覆盖：
 * 1. 本机没填过 —— iPad 首次打开就属于这种
 * 2. 当前值与「上次内置写入的值」相同，但内置常量已经换了新 Key
 *
 * 一种情况不能动：用户自己手填了别的 Key。判断依据是 `builtinKeyApplied`——
 * 它只在「内置写入」时更新，用户手改 Key 不会改它，所以两者不一致就说明是人填的。
 */
export function shouldApplyBuiltinKey(
  current: BuiltinKeyState,
  builtin: string = BUILTIN_API_KEY
): boolean {
  if (!builtin) return false;
  if (!current.deepseekApiKey) return true;
  if (current.deepseekApiKey === builtin) return false;
  // 有值但不是当前内置：只有「它的确是上一次内置灌进去的」才可以覆盖
  return !!current.builtinKeyApplied && current.deepseekApiKey === current.builtinKeyApplied;
}
