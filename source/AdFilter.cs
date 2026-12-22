using System;
using System.Collections.Generic;
using System.IO;
using Microsoft.Web.WebView2.Core;

internal sealed class AdFilter {
    readonly HashSet<string> domains=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    readonly HashSet<string> custom=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    string customPath;
    internal void LoadCustom(string profile){
        customPath=Path.Combine(profile,"blocked-hosts.txt");
        if(File.Exists(customPath))foreach(string line in File.ReadLines(customPath))custom.Add(line.Trim());
    }
    internal bool EditCustom(System.Windows.Forms.Form owner){
        using(var dialog=new System.Windows.Forms.Form()){
            dialog.Text="NEPUFLIX  /  Custom ad filters";
            dialog.StartPosition=System.Windows.Forms.FormStartPosition.CenterParent;
            dialog.ClientSize=new System.Drawing.Size(490,380);
            dialog.BackColor=System.Drawing.Color.FromArgb(27,19,45);
            dialog.ForeColor=System.Drawing.Color.White;
            dialog.Font=owner.Font;
            var help=new System.Windows.Forms.Label{Text="Block a domain and its subdomains. Enter one host per line, such as ads.example.org.",Left=20,Top=16,Width=450,Height=56};
            var input=new System.Windows.Forms.TextBox{Multiline=true,Left=20,Top=75,Width=450,Height=230,ScrollBars=System.Windows.Forms.ScrollBars.Vertical,Lines=new List<string>(custom).ToArray()};
            var save=new System.Windows.Forms.Button{Text="Save and reload",Left=296,Top=320,Width=174,Height=40,FlatStyle=System.Windows.Forms.FlatStyle.Flat};
            dialog.Controls.AddRange(new System.Windows.Forms.Control[]{help,input,save});
            save.Click+=delegate{
                var rules=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach(string line in input.Lines){
                    string host=line.Trim().TrimEnd('.');
                    if(host.Length==0)continue;
                    if(!host.Contains(".")||Uri.CheckHostName(host)!=UriHostNameType.Dns){
                        System.Windows.Forms.MessageBox.Show(dialog,"Enter a domain without a URL path or wildcard.",dialog.Text);
                        return;
                    }
                    try{rules.Add(new System.Globalization.IdnMapping().GetAscii(host));}
                    catch(ArgumentException){System.Windows.Forms.MessageBox.Show(dialog,"Invalid domain.");return;}
                }
                try{File.WriteAllLines(customPath,rules);}catch(Exception e){System.Windows.Forms.MessageBox.Show(dialog,e.Message);return;}
                custom.Clear();custom.UnionWith(rules);
                dialog.DialogResult=System.Windows.Forms.DialogResult.OK;
            };
            return dialog.ShowDialog(owner)==System.Windows.Forms.DialogResult.OK;
        }
    }
    public int Blocked {get;private set;}
    public int Popups {get;private set;}

    public bool Scripts {get;set;}
    public bool CookieRestricted {get;private set;}
    internal async System.Threading.Tasks.Task CookieProtection(CoreWebView2 web){
        web.Profile.PreferredTrackingPreventionLevel=CoreWebView2TrackingPreventionLevel.Strict;
        try{
            await web.CallDevToolsProtocolMethodAsync("Network.setCookieControls",
                "{\"enableThirdPartyCookieRestriction\":true,\"disableThirdPartyCookieMetadata\":true,\"disableThirdPartyCookieHeuristics\":true}");
            CookieRestricted=true;
        }catch(Exception){ /* Older runtimes retain their own cookie policy. */ }
    }
    internal bool Blocks(string raw){
        Uri uri;
        if(!Uri.TryCreate(raw,UriKind.Absolute,out uri))return false;
        var name=uri.IdnHost.TrimEnd('.');
        while(name.Length>0){
            if(domains.Contains(name)||custom.Contains(name))return true;
            var dot=name.IndexOf('.');
            if(dot<0)break;
            name=name.Substring(dot+1);
        }
        return false;
    }
    internal void Attach(CoreWebView2 web, CoreWebView2Environment env,string folder,System.Windows.Forms.ComboBox.ObjectCollection sites){
        foreach(string line in File.ReadLines(Path.Combine(folder,"ad-domains.txt"))){
            if(line.Length>0 && line[0]!='#')domains.Add(line);
        }
#if SMOKE
        domains.Add("ads.nepu.io");
#endif
        web.NewWindowRequested+=(s,e)=>{
            // A player click can also trigger a script-created pop-under.
            e.Handled=true;
            Popups++;
        };
        web.Settings.AreDefaultScriptDialogsEnabled=false;
        web.ScriptDialogOpening+=(s,e)=>{
            if(e.Kind==CoreWebView2ScriptDialogKind.Confirm &&
               (e.Message=="Replace all local Nepu profiles and lists with this backup?" || e.Message.StartsWith("Replace ")&&e.Message.EndsWith(" with this viewer file?")) &&
               System.Windows.Forms.MessageBox.Show(e.Message,"NEPUFLIX",System.Windows.Forms.MessageBoxButtons.YesNo)==System.Windows.Forms.DialogResult.Yes)
                e.Accept();
        };
        web.PermissionRequested+=(s,e)=>{
            if(e.PermissionKind==CoreWebView2PermissionKind.Notifications)
                e.State=CoreWebView2PermissionState.Deny;
        };
        web.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All,CoreWebView2WebResourceRequestSourceKinds.All);
        web.WebResourceRequested+=(s,e)=>{
            Uri uri;

            if(!Uri.TryCreate(e.Request.Uri,UriKind.Absolute,out uri)||(uri.Scheme!="https"&&uri.Scheme!="http"))return;
            bool script=Scripts&&e.ResourceContext==CoreWebView2WebResourceContext.Script;
            if(e.ResourceContext==CoreWebView2WebResourceContext.Document&&sites.Contains(uri.IdnHost))return;
            if(!Blocks(e.Request.Uri)&&(!script||uri.IdnHost==new Uri(web.Source).IdnHost)){
                if(uri.Scheme=="http"&&uri.IsDefaultPort)
                    e.Request.Uri=new UriBuilder(uri){Scheme="https",Port=-1}.Uri.AbsoluteUri;
                return;
            }
            Blocked++;
            e.Response=env.CreateWebResourceResponse(null,403,"Blocked","Cache-Control: no-store");
        };
    }
}
