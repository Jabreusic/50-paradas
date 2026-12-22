from playwright.sync_api import sync_playwright
import threading,http.server,os,time
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%d/?debug=route'%server.server_port
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 # Sólo instrumentar las respuestas del servidor de pruebas. Exponer el reloj
 # de ruta permite reproducir estaciones concretas sin alterar la partida real.
 for mobile in [False,True]:
  p=b.new_page(viewport={'width':390,'height':780} if mobile else {'width':800,'height':480},is_mobile=mobile,has_touch=mobile)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda m:print(m.text[:120]) if 'Audio' in m.text else None)
  def instrument(r):
   response=r.fetch()
   t=response.text()
   if 'sound.js' in r.request.url:
    t=t.replace('src.start(0,','window.calls.push(name);src.start(0,').replace('return {start,stop,event','window.calls=[];window.inspectMix=()=>[Object.keys(buffers).length,loops.size,active.size,!!voice,Object.values(buffers).reduce((n,b)=>n+b.length*4,0)];return {start,stop,event')
    t=t.replace('apply();\n        const t','window.meter=ctx.createAnalyser();buses.master.connect(meter);apply();\n        const t')
   else:
    t=t.replace('const debugMode=', '''window.testRoute=route;window.finish=()=>endGame(false);
    window.advance=dt=>{processRouteEvents(route.tick(dt,freeSeats()));sound.tick(route,dt);updateSteps();updateRadio();};
    const debugMode=''')
   r.fulfill(response=response,body=t)
  p.route('**/?debug=route',instrument)
  p.route('**/sound.js',instrument)
  if mobile:p.route('**/audio/drip.mp3',lambda r:r.fulfill(status=404))
  ev=p.evaluate
  p.goto(url)
  p.wait_for_function('window.testRoute && !document.querySelector("#startBtn").disabled')
  assert ev('!P50Sound.context')
  ev('''()=>{for(const [i,kind] of ['safe','empty','late-monster','late-monster'].entries())
  testRoute.manifest[i]={stop:i+1,kind,people:ParadaInspection.scenarioPassengers(i+1,kind,Math.random)}}''')
  if not mobile:p.click('#quickMode')
  p.click('#startBtn')
  p.wait_for_function('inspectMix()[0]==='+str(16 if mobile else 17),timeout=15000)
  p.wait_for_function('calls.includes("rails")')
  p.wait_for_timeout(350)
  peak='''()=>{let a=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(a);return Math.max(...a.map(Math.abs))}'''
  print('mobile',mobile,ev('inspectMix()'),ev(peak))
  assert ev(peak)>0
  p.keyboard.press('p')
  p.wait_for_function('P50Sound.context.state==="suspended"')
  p.click('#pauseScreen summary')
  p.check('#pauseScreen [name=mute]')
  ev('''()=>{let i=document.querySelector('#pauseScreen [name=train]');i.value=46;i.dispatchEvent(new Event('input',{bubbles:true}))}''')
  p.click('#resumeRoute')
  p.wait_for_timeout(500)
  assert ev(peak)<.0001
  p.keyboard.press('p')
  p.uncheck('#pauseScreen [name=mute]')
  p.click('#resumeRoute')
  print('restored',ev('calls'))
  ev('''()=>{let r=testRoute;if(r.phase==='travel'){advance(Math.max(0,r.duration-r.elapsed-1));advance(r.duration-r.elapsed+.01)}advance(1);advance(.6)}''')
  assert ev('calls.some(n=>n.startsWith("step")) && calls.includes("brake") && calls.includes("open")')
  ev('''()=>{testRoute.close();advance(1.06);if(testRoute.phase!=="departing"||testRoute.speed<=0)throw Error("departure");advance(1.2)}''')
  if mobile:
   ev('advance(2)')
   p.wait_for_function('inspectMix()[3]')
   print('radio',ev('inspectMix()'))
   ev('testRoute.story.choose(0);testRoute.advanceRadio()')
  ev('advance(testRoute.duration-testRoute.elapsed+1)')
  assert ev('testRoute.kind==="empty" && !testRoute.actors.length')
  ev('''()=>{testRoute.close();advance(1.06);advance(1.2);advance(testRoute.duration-testRoute.elapsed+3.8);testRoute.close();advance(1.06);advance(1.5)}''')
  print('impact',ev('[testRoute.phase,testRoute.knocks,calls]'))
  assert ev('testRoute.knocks===1 && calls.filter(n=>n==="hit").length===1')
  ev('''()=>{if(testRoute.phase==="departing")advance(testRoute.duration-testRoute.elapsed+.01);advance(testRoute.duration-testRoute.elapsed+5.1)}''')
  assert ev('calls.includes("breath")')
  ev('finish()')
  p.wait_for_timeout(450)
  assert ev(peak)<.0001 and ev('inspectMix().slice(1,4)')==[0,0,False]
  p.click('#startBtn')
  p.wait_for_function('window.testRoute && !document.querySelector("#startBtn").disabled')
  assert ev('!P50Sound.context && document.querySelector("#overlay [name=train]").value==="46"')
  p.click('#startBtn')
  p.wait_for_function('calls.includes("motor")')
  assert not errors,errors
  print('PASS',mobile)
  p.close()
