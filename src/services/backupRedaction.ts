/**
 * 备份/同步的密钥脱敏。
 *
 * 为什么单独一个模块：`exportFullBackupJson` 会被自动同步调用，把整包数据推到电脑
 * 落成明文 JSON（`.backups/sync/*.json`）。settings 表里存着 deepseekApiKey，
 * 如果原样导出，等于每次同步都把 API Key 抄一份到磁盘上——目录一旦被云盘同步、
 * 打包分享或误提交，密钥就泄了。
 *
 * 这里把「什么是设备凭证」的判定集中到一处：Key 属于设备，不属于学习资产，
 * 不随备份走。恢复时各设备自己填一次。
 *
 * 特意不 import Dexie / 数据库模块，保持纯函数——这样能被单测覆盖。
 */

/** 只要对象带 deepseekApiKey 字段就适用，避免和 AppSettings 的类型强绑定 */
export interface SecretBearing {
  deepseekApiKey?: string;
}

/**
 * 返回脱敏后的新数组，不改原对象。
 * 保留记录本身（其它设置项要跟着备份走），只把 Key 清空。
 */
export function redactSettingsForBackup<T extends SecretBearing>(settings: T[]): T[] {
  return settings.map((s) => ({ ...s, deepseekApiKey: '' }));
}

/**
 * 导入时的反向保护：备份里的 Key 一定是空的，若直接写入会把本机已有的 Key 冲掉。
 * 传入备份中的设置与本机 Key，返回可以安全写库的数组：
 * 备份里带 Key 就尊重备份（老版本备份 / 手改文件），否则补回本机 Key。
 */
export function mergeSettingsKeepingLocalKey<T extends SecretBearing>(
  incoming: T[],
  localKey: string
): T[] {
  return incoming.map((s) => (s.deepseekApiKey ? s : { ...s, deepseekApiKey: localKey }));
}
