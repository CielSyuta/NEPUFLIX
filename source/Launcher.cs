// Build with build.ps1 using the Windows .NET Framework compiler.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;

sealed class Browser {
    public readonly string Id, Name, FileName;
    public readonly Icon Logo;
    public Browser(string id, string name, string path) {
        Id=id; Name=name; FileName=path;
        try { Logo=Icon.ExtractAssociatedIcon(path); } catch (Exception) { }
    }
    // Persist an ID only. Never execute an argument, a path from preferences or a registry command.
    static readonly string[] Roots={
        Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
        Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)
    };
    static void Find(List<Browser> list,string id,string name,params string[] paths) {
        foreach(string root in Roots) foreach(string relative in paths) {
            if (String.IsNullOrWhiteSpace(root)) continue;
            string path=Path.Combine(root,relative);
            if (File.Exists(path)) { list.Add(new Browser(id,name,path)); return; }
        }
    }
    public static List<Browser> Installed() {
        List<Browser> result=new List<Browser>();
        Find(result,"brave","Brave",@"BraveSoftware\Brave-Browser\Application\brave.exe");
        Find(result,"chrome","Google Chrome",@"Google\Chrome\Application\chrome.exe");
        Find(result,"edge","Microsoft Edge",@"Microsoft\Edge\Application\msedge.exe");
        Find(result,"vivaldi","Vivaldi",@"Vivaldi\Application\vivaldi.exe",@"Programs\Vivaldi\Application\vivaldi.exe");
        return result;
    }
    public static string Arguments {get{return "--app=\"" + Studio.Home.Split('#')[0]+"#nepu-lounge\" --start-maximized";}}
    public void Settings(string page) {
        using(Process p=Process.Start(new ProcessStartInfo(FileName,page){UseShellExecute=false})) {}
    }
    static readonly string Pref=Path.Combine(Roots[2],"NEPUFLIX","browser.txt");
    public static int Selection(List<Browser> browsers,string id) {
        return Math.Max(0,browsers.FindIndex(b=>b.Id==id));
    }
    public static int Preferred(List<Browser> browsers) {
        try { return Selection(browsers,File.ReadAllText(Pref).Trim()); } catch (Exception) { return 0; }
    }
    public void Launch() {
        if (!File.Exists(FileName)) throw new FileNotFoundException(Name+" is no longer installed.");
        using(Process p=Process.Start(new ProcessStartInfo(FileName,Arguments){UseShellExecute=false})) { }
        try { Directory.CreateDirectory(Path.GetDirectoryName(Pref)); File.WriteAllText(Pref,Id); }
        catch (Exception) { /* Preferences are optional on read-only systems. */ }
    }
}

class Picker : Form {
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int property, ref int value, int size);
    static readonly Color Base=Color.FromArgb(14,14,18), Fore=Color.FromArgb(249,249,252),
        Sub=Color.FromArgb(174,175,188), Red=Color.FromArgb(255,60,85);
    readonly List<Browser> browsers;
    readonly List<Tile> choices=new List<Tile>();
    readonly Tile open,folder;
    readonly Label hint;
    int selected;
    float scale=1;
    int S(int n){return (int)Math.Round(n*scale);}
    Rectangle R(int x,int y,int width,int height){return new Rectangle(S(x),S(y),S(width),S(height));}
    Font Face(float size,bool bold) {return new Font(bold?"Segoe UI Semibold":"Segoe UI",size*scale,FontStyle.Regular,GraphicsUnit.Pixel);}
    Label Caption(string text,int x,int y,int width,int height,float size,Color color,bool bold) {
        Label label=new Label{Text=text,Bounds=R(x,y,width,height),AutoSize=false,Font=Face(size,bold),
            BackColor=Color.Transparent,ForeColor=color,TextAlign=ContentAlignment.MiddleLeft,UseMnemonic=false};
        Controls.Add(label);return label;
    }
    public Picker(List<Browser> installed,bool preview) {
        browsers=installed;
        Text="NEPUFLIX";
        FormBorderStyle=FormBorderStyle.FixedSingle; MaximizeBox=false;
        DoubleBuffered=true; StartPosition=FormStartPosition.CenterScreen;
        BackColor=Base; ForeColor=Fore; AutoScaleMode=AutoScaleMode.None;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        using(Graphics g=CreateGraphics()) scale=preview?1:g.DpiX/96f;
        scale=Math.Min(scale,Math.Max(.70f,(Screen.FromHandle(Handle).WorkingArea.Height-68f)/(390+72*browsers.Count)));
        int dark=1;
        try { DwmSetWindowAttribute(Handle,20,ref dark,4); } catch (Exception) {}
        int bottom=149+72*browsers.Count;
        ClientSize=new Size(S(470),S(bottom+225));
        using(var stream=typeof(Picker).Assembly.GetManifestResourceStream("brand.png")){
            if(stream!=null)using(var picture=Image.FromStream(stream))
                Controls.Add(new PictureBox{Image=new Bitmap(picture),Bounds=R(28,5,184,62),SizeMode=PictureBoxSizeMode.Zoom,TabStop=false});
        }
        Caption("Choose a browser",28,63,420,46,32,Fore,true);
        Caption("Your Watchlist and progress stay in each browser.",29,109,428,24,15,Sub,false);
        for(int i=0;i<browsers.Count;i++) {
            int index=i;
            Tile row=new Tile(this,browsers[i],"",0){Bounds=R(30,149+72*i,410,62),TabIndex=i};
            row.Click+=delegate{Choose(index);};
            row.GotFocus+=delegate{Choose(index);};
            choices.Add(row);Controls.Add(row);
        }
        hint=Caption("",29,bottom,416,47,14,Sub,false);
        open=new Tile(this,null,"Open",1){Bounds=R(30,bottom+59,410,49),TabIndex=browsers.Count};
        open.Click+=delegate{OpenApp();};
        folder=new Tile(this,null,"Open extension folder",2){Bounds=R(114,bottom+117,242,38),TabIndex=browsers.Count+1};
        folder.Click+=delegate{
            string dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"nepu-lounge");
            if(!File.Exists(Path.Combine(dir,"manifest.json"))) {
                MessageBox.Show(this,"Keep the nepu-lounge folder next to the launcher.","Extension folder missing");return;
            }
            try { Process.Start(new ProcessStartInfo(dir){UseShellExecute=true}); }
            catch(Exception ex){MessageBox.Show(this,ex.Message,Text);}
        };
        Controls.Add(open);Controls.Add(folder);AcceptButton=open;
        Tool("Audio output",22,bottom+167,108,delegate{Process.Start(new ProcessStartInfo("ms-settings:apps-volume"){UseShellExecute=true});});
        Tool("Extensions",131,bottom+167,101,delegate{if(browsers.Count>0)browsers[selected].Settings("chrome://extensions/");});
        Tool("Privacy",233,bottom+167,89,delegate{if(browsers.Count>0)browsers[selected].Settings(browsers[selected].Id=="brave"?"brave://settings/shields":"chrome://settings/privacy");});
        Tool("Status",324,bottom+167,109,delegate{Process.Start(new ProcessStartInfo(Studio.Status){UseShellExecute=true});});
        if(!preview)Shown+=delegate{Studio.Chime();};
        if(browsers.Count==0) {
            hint.Text="No supported browser found. Install Brave, Chrome, Edge or Vivaldi in its standard Windows location.";
            open.Text="No browser available";open.Enabled=false;
        } else {
            Choose(preview?0:Browser.Preferred(browsers));
            ActiveControl=choices[selected];
        }
    }
    protected override void OnPaint(PaintEventArgs e){
        base.OnPaint(e);
        var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
        using(var b=new SolidBrush(Red)) {
            foreach(var pos in new[]{new Point(397,38),new Point(421,26),new Point(426,54)}) {
                int a=pos.X==397?13:6;
                g.FillPolygon(b,new Point[]{new Point(S(pos.X-a),S(pos.Y)),new Point(S(pos.X-2),S(pos.Y-2)),
                    new Point(S(pos.X),S(pos.Y-a)),new Point(S(pos.X+2),S(pos.Y-2)),new Point(S(pos.X+a),S(pos.Y)),
                    new Point(S(pos.X+2),S(pos.Y+2)),new Point(S(pos.X),S(pos.Y+a)),new Point(S(pos.X-2),S(pos.Y+2))});
            }
        }
    }
    void Choose(int index) {
        selected=index;
        var browser=browsers[index];
        for(int i=0;i<choices.Count;i++){
            choices[i].Picked=i==index;choices[i].Invalidate();
            choices[i].AccessibleDescription=i==index?"Selected":"Select this browser";
        }
        open.Text="Open in "+browser.Name;
        hint.Text=browser.Id=="brave"
          ?"Uses NEPUFLIX in your Brave profile. Your last section opens automatically."
          :"First time here? In Extensions, enable Developer mode and use Load unpacked to select the nepu-lounge folder.";
    }
    void Tool(string label,int x,int y,int width,Action action){
        var button=new Tile(this,null,label,2){Bounds=R(x,y,width,38)};
        button.Click+=delegate{try{action();}catch(Exception ex){MessageBox.Show(this,ex.Message,Text);}};
        Controls.Add(button);
    }
    async void OpenApp(){
        if(!open.Enabled)return;
        open.Enabled=false;hint.Text="Checking Nepu…";hint.BackColor=Base;
        var browser=browsers[selected];
        bool available=await Studio.Available();
        if(IsDisposed)return;
        open.Enabled=true;
        if(!available){
            hint.BackColor=Color.DarkRed;hint.ForeColor=Color.White;
            hint.Text="  NEPU UNAVAILABLE   •   The domain may have moved.\n  Open Status for current domains, or retry.";
            open.Text="Retry connection";return;
        }
        try { browser.Launch(); Close(); }
        catch(Exception ex) { MessageBox.Show(this,ex.Message,"Unable to open NEPUFLIX"); }
    }
    protected override bool ProcessCmdKey(ref Message msg,Keys keyData) {
        if(keyData==Keys.Escape){Close();return true;}
        if(keyData==Keys.Enter&&(ActiveControl==open||choices.Contains(ActiveControl as Tile))){OpenApp();return true;}
        if(choices.Count>0&&(keyData==Keys.Down||keyData==Keys.Up)) {
            choices[(selected+(keyData==Keys.Down?1:-1)+choices.Count)%choices.Count].Focus();return true;
        }
        return base.ProcessCmdKey(ref msg,keyData);
    }
    sealed class Tile : Button {
        readonly Picker owner; readonly Browser browser; readonly int mode;
        bool hover; public bool Picked;
        public Tile(Picker form,Browser item,string label,int type){
            owner=form;browser=item;mode=type;
            FlatStyle=FlatStyle.Flat; FlatAppearance.BorderSize=0; Cursor=Cursors.Hand;
            DoubleBuffered=true;Font=owner.Face(type==2?14:17,true);
            Text=item==null?label:item.Name+(item.Id=="brave"?" (Recommended)":"");
            BackColor=Base; ForeColor=Fore;
        }
        protected override void OnMouseEnter(EventArgs e){base.OnMouseEnter(e);hover=true;Invalidate();}
        protected override void OnMouseLeave(EventArgs e){base.OnMouseLeave(e);hover=false;Invalidate();}
        protected override void OnGotFocus(EventArgs e){base.OnGotFocus(e);Invalidate();}
        protected override void OnLostFocus(EventArgs e){base.OnLostFocus(e);Invalidate();}
        static void Box(Graphics g,Rectangle r,int radius,Color fill,Color line,float thickness){
            using(GraphicsPath p=new GraphicsPath()){
                int d=radius*2;
                p.AddArc(r.Left,r.Top,d,d,180,90);p.AddArc(r.Right-d,r.Top,d,d,270,90);
                p.AddArc(r.Right-d,r.Bottom-d,d,d,0,90);p.AddArc(r.Left,r.Bottom-d,d,d,90,90);
                p.CloseFigure();
                using(Brush b=new SolidBrush(fill))g.FillPath(b,p);
                if(line.A!=0)using(Pen pen=new Pen(line,thickness))g.DrawPath(pen,p);
            }
        }
        static void LabelText(Graphics g,string value,Rectangle rect,Font font,Color color,bool center) {
            TextRenderer.DrawText(g,value,font,rect,color,TextFormatFlags.VerticalCenter|TextFormatFlags.SingleLine|
                TextFormatFlags.NoPadding|(center?TextFormatFlags.HorizontalCenter:TextFormatFlags.Left));
        }
        protected override void OnPaint(PaintEventArgs e) {
            var g=e.Graphics;g.Clear(Base);g.SmoothingMode=SmoothingMode.AntiAlias;
            var bounds=new Rectangle(1,1,Width-3,Height-3);
            bool hot=hover||Focused;
            if(mode!=0){
                Color fill=mode==1?(Enabled?(hot?Color.White:Fore):Sub):(hot?Color.FromArgb(30,30,36):Base);
                Box(g,bounds,owner.S(12),fill,Focused?Red:Color.Transparent,1.5f*owner.scale);
                LabelText(g,Text,ClientRectangle,Font,mode==1?Base:(hot?Fore:Sub),true);
                if(mode==1&&Enabled)using(var pen=new Pen(Base,1.7f*owner.scale)){
                    int x=Width-owner.S(29),y=Height/2,a=owner.S(6);
                    g.DrawLine(pen,x-a,y,x+a,y);g.DrawLines(pen,new Point[]{new Point(x,y-a),new Point(x+a,y),new Point(x,y+a)});
                }
                return;
            }
            Box(g,bounds,owner.S(14),Picked?Color.FromArgb(41,25,34):hot?Color.FromArgb(36,36,43):Color.FromArgb(26,26,32),
                Picked?Red:Color.FromArgb(51,51,61),Picked?1.5f*owner.scale:1);
            if(browser.Logo!=null)g.DrawIcon(browser.Logo,owner.R(17,15,32,32));
            LabelText(g,browser.Name,owner.R(64,0,211,62),Font,Fore,false);
            if(browser.Id=="brave"){
                Rectangle badge=owner.R(136,18,114,26);
                Box(g,badge,owner.S(12),Color.FromArgb(78,30,45),Color.Transparent,0);
                using(Font small=owner.Face(13,true))LabelText(g,"Recommended",badge,small,Color.FromArgb(255,160,173),true);
            }
            using(Pen pen=new Pen(Picked?Red:Sub,1.7f*owner.scale))g.DrawEllipse(pen,owner.R(371,22,18,18));
            if(Picked)using(Brush b=new SolidBrush(Red))g.FillEllipse(b,owner.R(375,26,10,10));
        }
    }
    [STAThread] static int Main(string[] args) {
        var installed=Browser.Installed();
#if CHECK
        foreach(var b in installed)Console.WriteLine(b.Id+" "+b.FileName);
        if(installed.Count==0||installed[0].Id!="brave"||Browser.Selection(installed,"uninstalled")!=0)return 2;
        for(int i=0;i<installed.Count;i++)if(Browser.Selection(installed,installed[i].Id)!=i)return 3;
        if(args.Length==0)return 0;
#endif
        SetProcessDPIAware();Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
#if CHECK
        using(var picker=new Picker(installed,true)) {
            using(var frame=new Bitmap(picker.ClientSize.Width,picker.ClientSize.Height)){
                using(Graphics g=Graphics.FromImage(frame)) {
                    g.Clear(Base);picker.OnPaint(new PaintEventArgs(g,picker.ClientRectangle));
                }
                foreach(Control control in picker.Controls)control.DrawToBitmap(frame,control.Bounds);
                frame.Save(args[0],System.Drawing.Imaging.ImageFormat.Png);
            }
        }
#else
        Application.Run(new Picker(installed,false));
#endif
        return 0;
    }
}
