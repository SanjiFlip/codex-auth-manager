using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace AntigravitySwitcher
{
    internal sealed class WslCredentialStore : ICredentialStore
    {
        internal const uint UnifiedFileFormat = 1;
        private readonly Guid distributionId;

        // This is the desktop language server's unified file store. Leave the
        // classic store and standalone CLI credentials alone.
        private const string Script = @"
set -eu
dir=$HOME/.gemini
file=$dir/jetski-standalone-oauth-token-unified
classic=$dir/jetski-standalone-oauth-token
if [ -L ""$dir"" ] || [ -L ""$file"" ] || [ -e ""$classic"" ] || [ -L ""$classic"" ]; then exit 4; fi
if [ -e ""$file"" ] && { [ ! -f ""$file"" ] || [ ! -s ""$file"" ]; }; then exit 4; fi
case ""$1"" in
  read)
    if [ -f ""$file"" ]; then head -c 32769 -- ""$file""; fi ;;
  idle|write|delete)
    for entry in /proc/[0-9]*/comm; do
      IFS= read -r name 2>/dev/null < ""$entry"" || continue
      case ""$name"" in
        language_server*|agy|antigravity-cli) exit 3 ;;
      esac
    done
    case ""$1"" in
      write)
        umask 077
        tmp=$(mktemp ""$dir/.cam-agv-XXXXXXXX"")
        trap 'rm -f -- ""$tmp""' EXIT
        base64 -d > ""$tmp"" <<'CAM_AGV_PAYLOAD'
__CAM_AGV_PAYLOAD__
CAM_AGV_PAYLOAD
        [ ""$(wc -c < ""$tmp"")"" -eq ""$2"" ]
        mv -fT -- ""$tmp"" ""$file"" ;;
      delete) rm -f -- ""$file"" ;;
    esac ;;
  *) exit 2 ;;
esac
";

        internal WslCredentialStore(Guid distributionId) { this.distributionId = distributionId; }

        internal static string QuoteArgument(string value)
        {
            // Escape backslashes before quotes, including the closing quote.
            return "\"" + Regex.Replace(value, @"(\\*)(""|$)", match =>
                new string('\\', 2 * match.Groups[1].Length + match.Groups[2].Length) + match.Groups[2].Value) + "\"";
        }

        private byte[] Run(string operation, byte[] payload = null)
        {
            var start = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "wsl.exe"))
            {
                Arguments = "--distribution-id " + distributionId.ToString("D") + " --exec sh -s -- " + operation + " " +
                    (payload == null ? "0" : payload.Length.ToString(System.Globalization.CultureInfo.InvariantCulture)),
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardInput = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true
            };
            using (var process = Process.Start(start))
            using (var output = new MemoryStream())
            {
                Task read = process.StandardOutput.BaseStream.CopyToAsync(output);
                Task discard = process.StandardError.BaseStream.CopyToAsync(Stream.Null);
                byte[] script = Encoding.UTF8.GetBytes(Script.Replace("\r", "").Replace("__CAM_AGV_PAYLOAD__",
                    payload == null ? "" : Convert.ToBase64String(payload)));
                Task write = process.StandardInput.BaseStream.WriteAsync(script, 0, script.Length);
                if (!write.Wait(10000))
                {
                    if (!process.HasExited) process.Kill();
                    throw new IOException("WSL 登录组件启动超时。");
                }
                process.StandardInput.Close();
                Array.Clear(script, 0, script.Length);
                if (!process.WaitForExit(10000) || !Task.WaitAll(new[] { read, discard }, 1000))
                {
                    if (!process.HasExited) process.Kill();
                    throw new IOException("读取或写入 WSL 登录状态超时。");
                }
                if (process.ExitCode == 3)
                    throw new InvalidOperationException("[ANTIGRAVITY_STILL_RUNNING] WSL 的 Antigravity 语言服务或 CLI 仍在运行。请从托盘退出桌面应用并关闭对应 CLI。");
                if (process.ExitCode == 4)
                    throw new InvalidOperationException("此 WSL 发行版使用经典凭据或非标准凭据路径。请在 Antigravity 内通过官方登录切换。");
                if (process.ExitCode != 0)
                    throw new IOException("无法访问此 WSL 发行版的 Antigravity 登录状态（退出码 " + process.ExitCode + "）。");
                return output.ToArray();
            }
        }

        public Credential Read()
        {
            byte[] data = Run("read");
            if (data.Length == 0) return null;
            if (data.Length > 32768) throw new IOException("WSL 登录文件大小异常。");
            return new Credential { StorageFormat = UnifiedFileFormat, Blob = data };
        }

        public void Write(Credential credential)
        {
            if (credential.StorageFormat != UnifiedFileFormat || credential.Blob.Length > 32768)
                throw new InvalidOperationException("账号快照与此 WSL 登录格式不匹配。");
            Run("write", credential.Blob);
        }

        public void Delete() { Run("delete"); }
        internal void RequireIdle() { Run("idle"); }
    }
}
