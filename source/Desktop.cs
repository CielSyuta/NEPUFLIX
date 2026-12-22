using System;
using System.IO;
using System.Drawing;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

sealed class Desktop : Form {
    readonly WebView2 view = new WebView2 { Dock=DockStyle.Fill,DefaultBackgroundColor=Color.FromArgb(12,12,19) };
    readonly Panel splash = new Panel { Dock=DockStyle.Fill,BackColor=Color.FromArgb(12,12,19) };
    readonly Label status = new Label { Dock=DockStyle.Bottom,Height=110,TextAlign=ContentAlignment.MiddleCenter,ForeColor=Color.White };
    readonly PictureBox brand = new PictureBox { SizeMode=PictureBoxSizeMode.Zoom };
    readonly FlowLayoutPanel options = new FlowLayoutPanel {Dock=DockStyle.Bottom,Height=65,Visible=false};
    readonly string folder=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"nepu-lounge");
    readonly string data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"NEPUFLIX","Desktop");
    readonly Timer animation=new Timer{Interval=16};
    readonly Stopwatch clock=Stopwatch.StartNew();
    readonly ComboBox sites=new ComboBox{DropDownStyle=ComboBoxStyle.DropDownList,Width=195};
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    CoreWebView2 web;
    readonly AdFilter shield=new AdFilter();
    bool full,first=true;
    FormWindowState saved;
    Rectangle previous;
    string host;
    string Pref {get{return Path.Combine(data,"domain.txt");}}
    public Desktop(){
        Text="NEPUFLIX";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        WindowState=FormWindowState.Maximized;MinimumSize=new Size(760,490);
        BackColor=splash.BackColor; Font=new Font("Segoe UI",11);
        Controls.Add(view);Controls.Add(splash);splash.BringToFront();
        using(var stream=typeof(Desktop).Assembly.GetManifestResourceStream("brand.png"))
        using(var image=Image.FromStream(stream)){
            var tinted=new Bitmap(image.Width,image.Height);
            using(var graphics=Graphics.FromImage(tinted))
            using(var colors=new System.Drawing.Imaging.ImageAttributes()){
                colors.SetColorMatrix(new System.Drawing.Imaging.ColorMatrix(new float[][] {
                    new[]{.72f,.46f,1f,0,0},new[]{.18f,.39f,0,0,0},new[]{.1f,.12f,0,0,0},
                    new[]{0f,0,0,1,0},new[]{0f,0,0,0,1}
                }));
                graphics.DrawImage(image,new Rectangle(0,0,image.Width,image.Height),0,0,image.Width,image.Height,GraphicsUnit.Pixel,colors);
            }
            brand.Image=tinted;
        }
        splash.BackColor=BackColor=Color.FromArgb(16,9,29);
        splash.Paint+=(s,e)=>{
            if(options.Visible||splash.Width<2)return;
            var center=new Point(splash.Width/2,splash.Height/2);
            using(var path=new System.Drawing.Drawing2D.GraphicsPath()){
                path.AddEllipse(center.X-530,center.Y-260,1060,520);
                using(var glow=new System.Drawing.Drawing2D.PathGradientBrush(path)){
                    glow.CenterColor=Color.FromArgb(65,32,107);
                    glow.SurroundColors=new[]{BackColor};
                    e.Graphics.FillPath(glow,path);
                }
            }
        };
        brand.BackColor=Color.Transparent;
        splash.Controls.Add(brand);splash.Controls.Add(status);splash.Controls.Add(options);
        options.Controls.Add(sites);
        ButtonAt("Retry",delegate{Switch(sites.Text);});
        ButtonAt("Network status",delegate{External(Studio.Status);});
        ButtonAt("Settings",delegate{Settings();});
        options.Resize+=delegate{options.Padding=new Padding(Math.Max(0,(Width-610)/2),0,0,0);};
        animation.Tick+=delegate{
            double x=Math.Min(1,clock.Elapsed.TotalMilliseconds/850);
            int width=(int)(Math.Min(480,Width*.5)*(1-.19*Math.Pow(1-x,4)));
            brand.SetBounds((splash.Width-width)/2,(splash.Height-width/3)/2,width,width/3);
            if(x>=1)animation.Stop();
        };
#if SMOKE
        data=Path.Combine(Path.GetTempPath(),"NF-check-"+Guid.NewGuid().ToString("N"));
        ShowInTaskbar=false;Opacity=0;
        Shown+=async delegate{
            await Start();
#if LIVE
            await Task.Delay(9000);
            Console.WriteLine(await web.ExecuteScriptAsync("[document.title,document.querySelectorAll('main a').length,document.querySelector('#nl-app')?.shadowRoot.querySelectorAll('.art').length]"));
            Console.WriteLine(await web.ExecuteScriptAsync("(()=>{const a=[...document.querySelector('#nl-app').shadowRoot.querySelectorAll('.art img')];return [a.length,a.filter(i=>i.naturalWidth>20).length,a.slice(0,2).map(i=>new URL(i.src).hostname),[...new Set([...document.links].map(a=>a.pathname.split('/')[1]).filter(s=>s.length<25))].slice(0,40)]})()"));
            if(await web.ExecuteScriptAsync("[...document.links].some(a=>a.pathname==='/anime') || !!document.querySelector('#nl-app')?.shadowRoot.querySelector('a[href*=\"/anime\"]')")=="true"){
                web.Navigate("https://nepu.io/anime");
                await Task.Delay(8000);
                Console.WriteLine(await web.ExecuteScriptAsync("(()=>{const a=[...document.querySelector('#nl-app').shadowRoot.querySelectorAll('.art img')];return [a.length,a.filter(i=>i.naturalWidth>20).length,document.querySelector('article img, .list-item img')?.getAttributeNames(),a.slice(0,2).map(i=>new URL(i.src).hostname),document.querySelector('img')?.getAttributeNames()]})()"));
            }
            foreach(string route in new[]{"movies","shows","categories","collections","discovery","trends","playlists","ebooks","feeds"}){
                web.Navigate("https://nepu.io/"+route);
                await Task.Delay(2700);
                Console.WriteLine(route+" "+await web.ExecuteScriptAsync("[document.title,document.querySelector('#nl-app')?.shadowRoot.querySelectorAll('.art').length,document.querySelector('.app-content')?.className]"));
            }
            web.Navigate("https://nepu.io/anime");
            await Task.Delay(3500);
            Console.WriteLine(await web.ExecuteScriptAsync("[...new Set([...document.links].filter(a=>a.pathname.startsWith('/show')||a.pathname.startsWith('/serie')).map(a=>[a.pathname.split('/')[1],a.parentElement.className].join(' ')))].slice(0,5)"));
            await web.ExecuteScriptAsync("(()=>{const link=[...document.links].find(a=>/^\\/(serie|series|show)\\//.test(a.pathname)&&a.origin===location.origin);if(link)location.assign(link.href)})()");
            await Task.Delay(4200);
            Console.WriteLine(await web.ExecuteScriptAsync("[document.title, [...document.querySelectorAll('[role=tabpanel],.tab-pane,.list-episodes,[role=tablist],.episode-list,.app-content, .movie-detail, .movie-poster')].slice(0,10).map(n=>[n.className,n.parentElement.className,n.querySelector('a')?.className]),document.querySelectorAll('video').length,document.querySelectorAll('.nf-episode-row').length]"));
            Close();return;
#else
            await Task.Delay(2600);
            if(web!=null){
                var result=await web.ExecuteScriptAsync("!!document.querySelector('#nl-app')?.shadowRoot.querySelector('.people-page')");
                Console.WriteLine("Profile selector "+result);
                Console.WriteLine(await web.ExecuteScriptAsync("(()=>{const ad=document.createElement('div');ad.className='ad-overlay';document.body.append(ad);const test=document.createElement('img');document.body.append(test);test.src='https://ads.nepu.io/banner.png';return test.src})()"));
                await web.ExecuteScriptAsync("window.open('https://ads.invalid','_blank')");
                await Task.Delay(500);
                Console.WriteLine("Cookie controls "+shield.CookieRestricted);
                Console.WriteLine("Windows "+shield.Popups+" requests "+shield.Blocked+" overlay "+await web.ExecuteScriptAsync("!!document.querySelector('.ad-overlay')"));
                var protectedPage=shield.Popups>0&&shield.Blocked>0&&!shield.Blocks("https://notpopads.net/")&&await web.ExecuteScriptAsync("!document.querySelector('.ad-overlay')")=="true";
                Console.WriteLine("Popup, ad request and overlay blocked "+protectedPage);
                
                
                web.Navigate("https://nepu.io/show/example/season/1/episode/1");
                await Task.Delay(800);
                await web.ExecuteScriptAsync("document.querySelector('#nl-screen').shadowRoot.querySelector('[data-cmd=full]')?.click()");
                await Task.Delay(200);
                var size=Bounds;
                await web.ExecuteScriptAsync("document.querySelector('[data-watch=next]')?.click()");
                await Task.Delay(1200);
                var stage=await web.ExecuteScriptAsync("location.pathname.endsWith('/episode/2') && document.documentElement.classList.contains('nl-cinema') && document.querySelector('.nl-stage')?.getBoundingClientRect().width===innerWidth");
                Console.WriteLine("Restored stage "+stage);
                var stable=full&&Bounds==size&&FormBorderStyle==FormBorderStyle.None&&stage=="true";
                Console.WriteLine("Fullscreen persisted "+stable);
                SetFull(false);
                web.Navigate("https://nepu.io/movie/trailer-test");
                await Task.Delay(1100);
                var centered=await web.ExecuteScriptAsync("(()=>{const r=document.querySelector('.nf-trailer-stage')?.getBoundingClientRect();return !!r&&r.width>300&&Math.abs(r.x+r.width/2-innerWidth/2)<2&&!document.querySelector('.nl-suggest-layout')})()");
                Console.WriteLine("Centered trailer "+centered);
                Environment.ExitCode=(result=="true"&&stable&&protectedPage&&centered=="true")?0:2;
            }else Environment.ExitCode=3;
            Close();
#endif
        };
#else
        Shown+=async delegate{clock.Restart();animation.Start();Studio.Chime();await Start();};
#endif
    }
    void ButtonAt(string label,Action run){
        var b=new Button{Text=label,AutoSize=true,FlatStyle=FlatStyle.Flat,ForeColor=Color.White};
        b.Click+=delegate{run();}; options.Controls.Add(b);
    }
    void External(string url){
        try{Process.Start(new ProcessStartInfo(url){UseShellExecute=true});}
        catch(Exception e){MessageBox.Show(this,e.Message,Text);}
    }
    async Task Start(){
        try{
            Directory.CreateDirectory(data);
            var script=File.ReadAllText(Path.Combine(folder,"domains.js"));
            sites.Items.AddRange(json.Deserialize<string[]>(script.Substring(script.IndexOf('[')).Trim().TrimEnd(';')));
            host=File.Exists(Pref)?File.ReadAllText(Pref):new Uri(Studio.Home).Host;
            if(!sites.Items.Contains(host))host="nepu.io";
            sites.SelectedItem=host;
            var config=new CoreWebView2EnvironmentOptions {AreBrowserExtensionsEnabled=true,EnableTrackingPrevention=true};
            var env=await CoreWebView2Environment.CreateAsync(null,data,config);
            await view.EnsureCoreWebView2Async(env);
            web=view.CoreWebView2;
            web.Settings.IsZoomControlEnabled=false;web.Settings.AreDevToolsEnabled=false;
            web.Settings.IsStatusBarEnabled=false;web.Settings.AreBrowserAcceleratorKeysEnabled=false;
            web.Settings.IsGeneralAutofillEnabled=false;
            web.Settings.IsPasswordAutosaveEnabled=false;
            web.Settings.IsPinchZoomEnabled=false;
            var ext=await web.Profile.AddBrowserExtensionAsync(folder);
            await ext.EnableAsync(true);
            web.NavigationStarting+=(s,e)=>{
                if(!Allowed(e.Uri)){
                    e.Cancel=true;
                    if(e.IsRedirected&&splash.Visible)Offline("The domain may have changed. Check network status.");
                    return;
                }
                if(!Playback(e.Uri))SetFull(false);
                view.ZoomFactor=1;
            };
            shield.LoadCustom(data);
            shield.Attach(web,env,folder,sites.Items);
            await shield.CookieProtection(web);
            web.WebMessageReceived+=(s,e)=>{
                if(!Allowed(e.Source))return;
                string msg=e.WebMessageAsJson;
                if(msg.StartsWith("\"link:")&&msg.Length<1500){
                    Uri link;
                    if(Uri.TryCreate(json.Deserialize<string>(msg).Substring(5),UriKind.Absolute,out link)
                        &&link.Scheme=="https"&&link.IsDefaultPort&&link.UserInfo==""
                        &&(link.AbsoluteUri=="https://github.com/CielSyuta/NEPUFLIX"||link.AbsoluteUri=="https://rar.to/"
                        ||(link.IdnHost=="www.youtube.com"&&(link.AbsolutePath=="/watch"||link.AbsolutePath=="/results"))))
                        External(link.AbsoluteUri);
                }
                if(msg=="\"full\""&&Playback(e.Source))SetFull(true);
                if(msg=="\"exit\"")SetFull(false);
                if(msg=="\"settings\"")BeginInvoke(new Action(Settings));
            };
            web.ContainsFullScreenElementChanged+=delegate{SetFull(web.ContainsFullScreenElement);};
            web.NavigationCompleted+=async(s,e)=>{
                if(e.WebErrorStatus==CoreWebView2WebErrorStatus.OperationCanceled)return;
                if((!e.IsSuccess && e.HttpStatusCode==0) || e.HttpStatusCode>=500 || (e.HttpStatusCode==404 && new Uri(web.Source).AbsolutePath=="/")){Offline("Nepu is unreachable. The domain may have changed.");return;}
                if(!Allowed(web.Source))return;
                if(first){first=false;await Task.Delay(Math.Max(0,900-(int)clock.ElapsedMilliseconds));}
                if(!IsDisposed){splash.Hide();view.Focus();}
            };
            web.ProcessFailed+=(s,e)=>{
                if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited||e.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited)
                    Offline("The player stopped responding. Retry or restart NEPUFLIX.");
            };
            await web.AddScriptToExecuteOnDocumentCreatedAsync(@"if(top===window){
              const mark=()=>{if(!document.documentElement)return;
                document.documentElement.dataset.nfDesktop='1';
                window.addEventListener('nf-external',e=>{
                  if(navigator.userActivation.isActive&&typeof e.detail==='string')chrome.webview.postMessage('link:'+e.detail);
                });
                window.addEventListener('keydown',e=>{if(e.ctrlKey&&e.key===','){e.preventDefault();chrome.webview.postMessage('settings')}});
                window.addEventListener('nf-window',e=>{if(['full','exit','settings'].includes(e.detail))chrome.webview.postMessage(e.detail)});
              };if(document.documentElement)mark();else document.addEventListener('DOMContentLoaded',mark,{once:true});
            }");
#if SMOKE
#if !LIVE
            web.AddWebResourceRequestedFilter("https://nepu.io/*",CoreWebView2WebResourceContext.All);
            web.WebResourceRequested+=(s,e)=>{
                var bytes=System.Text.Encoding.UTF8.GetBytes(e.Request.Uri.Contains("trailer-test")?
                    "<!doctype html><title>Trailer</title><main style='width:640px;margin-left:300px'><div id='oframeplayer'><iframe sandbox src='https://www.youtube.com/embed/example' srcdoc='fixture'></iframe></div></main>":
                    e.Request.Uri.Contains("/show/")?
                    "<!doctype html><title>Example</title><main><h1>Example</h1><div id='oframeplayer'><video></video></div><a href='/show/example/season/1/episode/2'>Next episode</a></main>":
                    "<!doctype html><html><head><title>Test</title></head><body><main><article><a href='/movie/test'><img alt='Test title' src='/poster'></a></article></main></body></html>");
                e.Response=env.CreateWebResourceResponse(new MemoryStream(bytes),200,"OK","Content-Type: text/html");
            };
#endif
#endif
            Switch(host);
        }catch(Exception e){Offline("Launch failed. "+e.Message);}
    }
    bool Allowed(string raw){
        Uri u;return Uri.TryCreate(raw,UriKind.Absolute,out u)&&u.Scheme=="https"&&u.IsDefaultPort&&u.UserInfo==""&&sites.Items.Contains(u.IdnHost);
    }
    bool Playback(string raw){return System.Text.RegularExpressions.Regex.IsMatch(new Uri(raw).AbsolutePath,@"^/(show|watch|movie)/");}
    void Switch(string domain){
        if(web==null){Application.Restart();return;}
        if(!sites.Items.Contains(domain))return;
        try{
            host=domain;sites.SelectedItem=domain;File.WriteAllText(Pref,domain);
            options.Hide();status.Text="";splash.BackColor=BackColor;splash.Show();
            web.Navigate("https://"+domain+"/#nepu-lounge");
        }catch(Exception e){Offline(e.Message);}
    }
    void Offline(string reason){
        Console.WriteLine(reason);
        SetFull(false);splash.BackColor=Color.FromArgb(127,10,40);status.Text=reason;
        options.Show();splash.Show();splash.BringToFront();
    }
    void SetFull(bool enabled){
        if(full==enabled)return;
        full=enabled;
        if(full){
            var monitor=Screen.FromControl(this);
            saved=WindowState;previous=saved==FormWindowState.Normal?Bounds:RestoreBounds;
            WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.None;Bounds=monitor.Bounds;
        }else{
            FormBorderStyle=FormBorderStyle.Sizable;Bounds=previous;WindowState=saved;
        }
        view.ZoomFactor=1;
    }
    protected override bool ProcessCmdKey(ref Message msg,Keys keys){
        if(keys==(Keys.Control|Keys.Oemcomma)){Settings();return true;}
        if(keys==Keys.F11){SetFull(!full);return true;}
        if(keys==Keys.Escape&&full){SetFull(false);if(web!=null)web.ExecuteScriptAsync("window.dispatchEvent(new Event('nf-exit'))");return true;}
        return base.ProcessCmdKey(ref msg,keys);
    }
    async void Settings(){
        if(web==null)return;
        var menu=new ContextMenuStrip{Font=Font,BackColor=Color.White,ShowImageMargin=false};
        var domains=new ToolStripMenuItem("Domain   /   "+host);
        foreach(string name in sites.Items){
            string mirror=name;
            var entry=new ToolStripMenuItem(name){Checked=name==host};
            entry.Click+=delegate{Switch(mirror);};domains.DropDownItems.Add(entry);
        }
        menu.Items.Add(domains);
        menu.Items.Add("Protection   /   "+(shield.CookieRestricted?"third-party cookies restricted":"runtime cookie defaults")).Enabled=false;
        var scripts=new ToolStripMenuItem("Block third-party scripts"){Checked=shield.Scripts};
        scripts.Click+=delegate{shield.Scripts=!shield.Scripts;web.Reload();};
        menu.Items.Add(scripts);
        menu.Items.Add("Custom ad filters…",null,delegate{if(shield.EditCustom(this))web.Reload();});
        menu.Items.Add("Blocked this session   /   "+shield.Popups+" popups, "+shield.Blocked+" requests").Enabled=false;
        menu.Items.Add("Network status",null,delegate{External(Studio.Status);});
        menu.Items.Add("Sound input and output",null,delegate{External("ms-settings:sound");});
        menu.Items.Add("Volume mixer",null,delegate{External("ms-settings:apps-volume");});
        menu.Items.Add("Clear image and disk cache",null,async delegate{
            try{await web.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache);MessageBox.Show(this,"Cache cleared.",Text);}
            catch(Exception e){MessageBox.Show(this,e.Message,Text);}
        });
        menu.Items.Add("Developer tools",null,delegate{web.Settings.AreDevToolsEnabled=true;web.OpenDevToolsWindow();});
        menu.Items.Add("GitHub and setup guide",null,delegate{External("https://github.com/CielSyuta/NEPUFLIX");});
        menu.Items.Add("Load extension folder…",null,async delegate{
            using(var dialog=new FolderBrowserDialog()){
                if(dialog.ShowDialog(this)!=DialogResult.OK)return;
                try{await web.Profile.AddBrowserExtensionAsync(dialog.SelectedPath);web.Reload();}
                catch(Exception e){MessageBox.Show(this,e.Message,Text);}
            }
        });
        try{
            foreach(var ext in await web.Profile.GetBrowserExtensionsAsync()){
                if(ext.Name=="NEPUFLIX")continue;
                var item=new ToolStripMenuItem(ext.Name){Checked=ext.IsEnabled};
                item.Click+=async delegate{try{await ext.EnableAsync(!ext.IsEnabled);web.Reload();}catch(Exception e){MessageBox.Show(this,e.Message,Text);}};
                menu.Items.Add(item);
            }
        }catch(Exception e){MessageBox.Show(this,e.Message,Text);}
        menu.Show(this,new Point(Math.Max(10,ClientSize.Width-menu.PreferredSize.Width-20),50));
    }
    [STAThread]static void Main(){
        Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Application.Run(new Desktop());
    }
}
