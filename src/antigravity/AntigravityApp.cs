using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Management;
using System.Runtime.InteropServices;
using System.Threading;
using Microsoft.Win32;

namespace AntigravitySwitcher
{
    public sealed class AppSettings
    {
        public string Executable { get; set; }
    }
    internal sealed class WslSettings
    {
        public string distro { get; set; }
    }
    public static class AntigravityApp
    {
        public static string Detect()
        {
            string[] candidates = {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Antigravity", "Antigravity.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Antigravity", "Antigravity.exe")
            };
            return candidates.FirstOrDefault(File.Exists) ?? "";
        }
        public static void Validate(string executable)
        {
            if (string.IsNullOrWhiteSpace(executable) || !File.Exists(executable) ||
                !Path.GetFileName(executable).Equals("Antigravity.exe", StringComparison.OrdinalIgnoreCase) ||
                !File.Exists(Path.Combine(Path.GetDirectoryName(executable), "resources", "app.asar")) ||
                !File.Exists(Path.Combine(Path.GetDirectoryName(executable), "resources", "bin", "language_server.exe")))
                throw new InvalidOperationException("请选择 Antigravity 桌面版的 Antigravity.exe；当前路径不存在或缺少所需组件。");
        }
        public static string Version(string executable)
        {
            try { return FileVersionInfo.GetVersionInfo(executable).FileVersion; }
            catch { return "未检测到"; }
        }
        [DllImport("shell32.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
        private static extern IntPtr CommandLineToArgvW(string command, out int count);

        [DllImport("kernel32.dll")]
        private static extern IntPtr LocalFree(IntPtr pointer);

        private static bool IsAntigravityPath(string path)
        {
            string value = path.Replace('/', '\\');
            return value.IndexOf("\\Antigravity\\", StringComparison.OrdinalIgnoreCase) >= 0 ||
                value.IndexOf("\\antigravity-cli\\", StringComparison.OrdinalIgnoreCase) >= 0;
        }

        public static bool RelatedRuntime(string executable, string command, string installation)
        {
            if (string.IsNullOrWhiteSpace(executable)) return false;
            if (!string.IsNullOrWhiteSpace(installation) &&
                executable.StartsWith(Path.GetDirectoryName(Path.GetFullPath(installation)) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) return true;
            if (IsAntigravityPath(executable)) return true;
            if (!Path.GetFileName(executable).Equals("node.exe", StringComparison.OrdinalIgnoreCase) ||
                string.IsNullOrWhiteSpace(command)) return false;

            // Only the Node entry script identifies the CLI. A later data or
            // workspace argument can point at Antigravity from any other tool.
            int count;
            IntPtr arguments = CommandLineToArgvW(command, out count);
            if (arguments == IntPtr.Zero) return false;
            try
            {
                for (int i = 1; i < count; i++)
                {
                    string entry = Marshal.PtrToStringUni(Marshal.ReadIntPtr(arguments, i * IntPtr.Size));
                    if (entry == "--" && i + 1 < count)
                        entry = Marshal.PtrToStringUni(Marshal.ReadIntPtr(arguments, ++i * IntPtr.Size));
                    else if (entry.StartsWith("--", StringComparison.Ordinal))
                    {
                        if (entry == "--eval" || entry == "--print" || entry.StartsWith("--eval=", StringComparison.Ordinal) ||
                            entry.StartsWith("--print=", StringComparison.Ordinal)) return false;
                        continue;
                    }
                    else if (entry.StartsWith("-", StringComparison.Ordinal)) return false;
                    // Node's first positional argument is the script.
                    string file = entry.Substring(Math.Max(entry.LastIndexOf('/'), entry.LastIndexOf('\\')) + 1);
                    return file.Equals("agy.js", StringComparison.OrdinalIgnoreCase) ||
                        IsAntigravityPath(entry) && (entry.EndsWith(".js", StringComparison.OrdinalIgnoreCase) ||
                            entry.EndsWith(".cjs", StringComparison.OrdinalIgnoreCase) || entry.EndsWith(".mjs", StringComparison.OrdinalIgnoreCase));
                }
                return false;
            }
            finally { LocalFree(arguments); }
        }
        public static List<int> Running(string executable = null, bool includeClients = true)
        {
            var ids = new HashSet<int>();
            var names = includeClients ? new[] { "Antigravity", "Antigravity-IDE", "agy", "antigravity-cli" } : new[] { "Antigravity" };
            foreach (string name in names)
                foreach (var process in Process.GetProcessesByName(name))
                    using (process) ids.Add(process.Id);
            if (!includeClients) return ids.ToList();
            // CLI and IDE extension sessions may share the credential. Inspect command lines locally, never log them.
            using (var search = new ManagementObjectSearcher("SELECT ProcessId, ExecutablePath, CommandLine FROM Win32_Process WHERE Name='node.exe' OR Name='language_server.exe' OR Name='language_server_windows_x64.exe'"))
            using (var found = search.Get())
                foreach (ManagementObject process in found)
                    using (process)
                    {
                        string command = process["CommandLine"] as string;
                        string runtime = process["ExecutablePath"] as string;
                        if (RelatedRuntime(runtime, command, executable))
                            ids.Add(Convert.ToInt32(process["ProcessId"]));
                    }
            return ids.ToList();
        }
        public static void RequireIdle(string executable = null, bool includeClients = true)
        {
            if (Running(executable, includeClients).Count > 0)
                throw new InvalidOperationException("[ANTIGRAVITY_STILL_RUNNING] " + (includeClients
                    ? "Antigravity 或共享 Windows 登录的 CLI / 语言服务仍在运行。"
                    : "Antigravity 桌面进程仍在运行，请从托盘退出应用。"));
        }
        public static void RequestClose(string executable, bool force = false, bool includeClients = true)
        {
            Validate(executable);
            foreach (int id in Running(executable, includeClients))
            {
                Process process;
                try { process = Process.GetProcessById(id); } catch (ArgumentException) { continue; }
                using (process)
                {
                    string file;
                    try { file = process.MainModule.FileName; }
                    catch (System.ComponentModel.Win32Exception) { continue; }
                    // Explicit force confirmation covers only this installation, never every Node/CLI process.
                    if (!file.StartsWith(Path.GetDirectoryName(Path.GetFullPath(executable)) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) continue;
                    if (force) { try { process.Kill(); } catch (InvalidOperationException) { } }
                    else if (process.MainWindowHandle != IntPtr.Zero) process.CloseMainWindow();
                }
            }
            for (int i = 0; i < 24; i++)
            {
                if (Running(executable, includeClients).Count == 0) return;
                Thread.Sleep(500);
            }
            RequireIdle(executable, includeClients);
        }
        internal static Dictionary<string, string> WslDistributions()
        {
            var distributions = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            using (var root = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Lxss"))
            {
                if (root == null) return distributions;
                foreach (string key in root.GetSubKeyNames())
                {
                    Guid id;
                    if (!Guid.TryParse(key, out id)) continue;
                    using (var registration = root.OpenSubKey(key))
                    {
                        string name = registration == null ? null : registration.GetValue("DistributionName") as string;
                        if (!string.IsNullOrWhiteSpace(name)) distributions[id.ToString("N")] = name;
                    }
                }
            }
            return distributions;
        }
        internal static string DefaultWslDistro(string distroOverride, string statePath)
        {
            if (!string.IsNullOrWhiteSpace(distroOverride)) return distroOverride;
            if (!File.Exists(statePath)) return null;
            try
            {
                var settings = Json.Parse<WslSettings>(File.ReadAllText(statePath));
                return settings == null ? null : settings.distro;
            }
            catch (ArgumentException) { return null; }
            catch (InvalidOperationException) { return null; }
        }
        internal static ProcessStartInfo LaunchInfo(string executable, string distro)
        {
            return new ProcessStartInfo(executable)
            {
                UseShellExecute = true,
                WorkingDirectory = Path.GetDirectoryName(executable),
                Arguments = WslCredentialStore.QuoteArgument("--wsl-distro=" + distro)
            };
        }
        public static void Launch(string executable, string distro)
        {
            Validate(executable);
            using (var process = Process.Start(LaunchInfo(executable, distro)))
            {
                if (process == null) throw new IOException("无法确认 Antigravity 启动。");
                if (process.WaitForExit(1500)) throw new IOException("Antigravity 启动后立即退出。");
            }
        }
    }
}
