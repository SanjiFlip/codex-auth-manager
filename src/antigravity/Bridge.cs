using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Security.Principal;

namespace AntigravitySwitcher
{
    public sealed class Request
    {
        public string action { get; set; }
        public string id { get; set; }
        public string name { get; set; }
        public string executable { get; set; }
        public bool forceClose { get; set; }
        public string runtime { get; set; }
    }
    public static class Bridge
    {
        public static int Main(string[] args)
        {
            Console.InputEncoding = new UTF8Encoding(false);
            Console.OutputEncoding = new UTF8Encoding(false);
            try
            {
                if (args.Length == 2 && args[0] == "--self-test") return SelfTests.Run(Path.GetFullPath(args[1]));
                if (args.Length != 0) throw new InvalidOperationException("无效参数。");
                var request = Json.Parse<Request>(Console.ReadLine());
                bool first;
                using (var mutex = new Mutex(true, @"Local\AntigravityAccountSwitcher-" + WindowsIdentity.GetCurrent().User.Value, out first))
                {
                    if (!first) throw new InvalidOperationException("另一个 Antigravity 切换操作或旧版切换器正在运行，请先关闭旧版切换器。");
                    try { Console.WriteLine(Json.Stringify(new { ok = true, data = Execute(request) })); }
                    finally { mutex.ReleaseMutex(); }
                }
                return 0;
            }
            catch (Exception ex)
            {
                // Only controlled application messages cross the process boundary.
                string message = ex is InvalidOperationException || ex is IOException || ex is System.ComponentModel.Win32Exception
                    ? ex.Message : "无法读取账号库或执行操作。请检查本机权限与加密文件。";
                Console.WriteLine(Json.Stringify(new { ok = false, error = message }));
                return 1;
            }
        }
        private static object Execute(Request r)
        {
            var windowsVault = new Vault(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AntigravityAccountSwitcher"));
            string settings = Path.Combine(windowsVault.Root, "settings.agvault");
            string exe = File.Exists(settings) ? windowsVault.Read<AppSettings>(settings).Executable : AntigravityApp.Detect();
            string defaultDistro = AntigravityApp.DefaultWslDistro(Environment.GetEnvironmentVariable("ANTIGRAVITY_WSL_DISTRO"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Antigravity", "wsl_state.json"));
            var distributions = AntigravityApp.WslDistributions();
            string defaultRuntime = distributions.FirstOrDefault(pair =>
                pair.Value.Equals(defaultDistro, StringComparison.OrdinalIgnoreCase)).Key ?? "windows";
            string runtime = r.runtime ?? (r.action == "state" ? defaultRuntime : "windows");
            string distro = null;
            if (runtime != "windows" && !distributions.TryGetValue(runtime, out distro))
                throw new InvalidOperationException("找不到选中的 WSL 发行版，请刷新运行环境。");
            var wslStore = distro == null ? null : new WslCredentialStore(Guid.ParseExact(runtime, "N"));
            var vault = distro == null ? windowsVault : new Vault(Path.Combine(windowsVault.Root, "wsl", runtime));
            var engine = new SwitchEngine(vault, wslStore == null
                ? (ICredentialStore)new WindowsCredentialStore(WindowsCredentialStore.AntigravityTarget) : wslStore,
                delegate { AntigravityApp.RequireIdle(exe, includeClients: wslStore == null); if (wslStore != null) wslStore.RequireIdle(); });
            string runtimeLabel = distro == null ? "Windows" : "WSL";
            string message = "";
            object switchStatus = null;
            string requestedIdentity = null;
            switch (r.action)
            {
                case "state": break;
                case "save": engine.SaveCurrent(r.name); break;
                case "rename": engine.Rename(r.id, r.name); break;
                case "remove": engine.Remove(r.id); break;
                case "configure":
                    AntigravityApp.Validate(r.executable);
                    exe = r.executable;
                    windowsVault.Write(settings, new AppSettings { Executable = exe });
                    break;
                case "open":
                    if (vault.Pending) throw new InvalidOperationException("请先恢复中断的切换。");
                    if (r.forceClose) AntigravityApp.RequestClose(exe, true, includeClients: false);
                    else AntigravityApp.RequireIdle(exe, includeClients: false);
                    AntigravityApp.Launch(exe, distro); break;
                case "switch":
                    // Validate target before requesting application shutdown.
                    Progress("checking");
                    requestedIdentity = vault.Get(r.id).Identity.Key;
                    if (vault.Pending) throw new InvalidOperationException("请先恢复中断的切换。");
                    if (r.runtime == null && defaultRuntime != "windows")
                        throw new InvalidOperationException("Antigravity 默认启动到 WSL。请选择账号所在的运行环境后再切换。");
                    AntigravityApp.Validate(exe);
                    Progress("closing");
                    AntigravityApp.RequestClose(exe, r.forceClose, includeClients: wslStore == null);
                    engine.Switch(r.id, delegate { AntigravityApp.Launch(exe, distro); },
                        delegate { AntigravityApp.RequestClose(exe, r.forceClose, includeClients: wslStore == null); }, Progress);
                    break;
                case "restore":
                    var backup = vault.Pending ? null : vault.Backups().FirstOrDefault(b => b.Id == r.id);
                    if (!vault.Pending && backup == null) throw new InvalidOperationException("找不到所选备份，请刷新。");
                    // Recovery must remain possible even after Antigravity is uninstalled.
                    if (vault.Pending) engine.RecoverPending(); else engine.Restore(backup);
                    message = "已恢复 " + runtimeLabel + " 的登录凭据。可点击打开 Antigravity 核对身份。";
                    break;
                default: throw new InvalidOperationException("不支持的操作。");
            }
            string warning = "";
            AccountIdentity current = null;
            try { current = engine.Current(); }
            catch (InvalidOperationException error) { warning = error.Message; }
            catch (IOException error) { warning = error.Message; }
            if (requestedIdentity != null)
            {
                string phase = RestartPhase(requestedIdentity, current);
                message = phase == "restarted"
                    ? "已在 " + runtimeLabel + " 模式重启。本机凭据与目标账号一致，请在 Antigravity 账号菜单确认实际登录。"
                    : "Antigravity 已重启，但未确认目标账号已生效。请在 Antigravity 内退出当前账号，并通过 Google 官方登录选择目标账号；不要反复自动切换。";
                switchStatus = new { phase = phase, message = message, identityVerified = false };
            }
            bool installed = false;
            try { AntigravityApp.Validate(exe); installed = true; } catch { }
            return new {
                supported = true, installed = installed, executable = exe, version = AntigravityApp.Version(exe), runtime = runtime,
                runtimes = new[] { new { id = "windows", label = "Windows" } }
                    .Concat(distributions.Select(entry => new { id = entry.Key, label = "WSL · " + entry.Value })).ToArray(),
                pending = vault.Pending, warning = warning, message = message, switchStatus = switchStatus,
                current = current == null ? null : current.Email,
                accounts = vault.Profiles().Select(p => new { id = p.Id, name = p.Name, email = p.Identity.Email,
                    current = current != null && current.Key == p.Identity.Key, savedAt = p.SavedUtc.ToString("o") }).ToArray(),
                backups = vault.Backups().Select(b => new { id = b.Id, reason = b.Reason, createdAt = b.CreatedUtc.ToString("o") }).ToArray()
            };
        }
        internal static string RestartPhase(string requestedIdentity, AccountIdentity current)
        {
            return current != null && current.Key == requestedIdentity ? "restarted" : "identity_unconfirmed";
        }
        private static void Progress(string phase)
        {
            string message;
            switch (phase)
            {
                case "checking": message = "正在检查目标账号与 Antigravity 安装位置"; break;
                case "closing": message = "正在关闭 Antigravity，等待进程完全退出"; break;
                case "saving": message = "正在保存当前账号的最新登录状态"; break;
                case "writing": message = "正在写入目标账号凭据并回读检查"; break;
                case "starting": message = "正在启动 Antigravity 并检查进程"; break;
                case "rollback": message = "切换未完成，正在恢复原登录凭据"; break;
                default: message = "Antigravity 已重启，请在账号菜单核对登录身份"; break;
            }
            Console.WriteLine(Json.Stringify(new { @event = "progress", phase = phase, message = message }));
        }
    }
}
