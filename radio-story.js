/* PARADA 50 · El canal nueve. Each decision belongs to a single journey.
   The manifest and the identity of the people on the platform never change. */
(function(root){
  'use strict';
  const stops=[2,6,11,16,22,29,35,42,49];
  const length=[22,24,26,23,28,25,27,24,30];
  const choice=(label,cost,reply,effect)=>({label,cost,reply,effect});
  class RadioStory{
    constructor(){
      this.history=[];this.current=null;this.flags={};
      this.guards=0;this.prevented=0;this.lowPower=0;this.efficient=0;
      this.trust=0;this.evidence=0;this.isolation=0;this.savedAtGate=0;
    }
    duration(target){return length[stops.indexOf(target)]||0;}
    begin(target,summary={}){
      const i=stops.indexOf(target);
      if(i<0||this.history.some(h=>h.stop===target))return null;
      if(this.current?.stop===target)return this.current;
      const f=this.flags;
      const scene=(voice,title,message,a,b)=>({stop:target,number:i+1,voice,title,message,options:[a,b]});
      const pick=(label,cost,reply,changes)=>choice(label,cost,reply,changes);
      switch(target){
        case 2:
          this.current=scene('Mara · Control','La tercera llamada',
            '«Soy Mara. Tu hermana Vera llegó al refugio. Dijo que, si llamabas, te preguntara qué había debajo de la cama». Otra voz repite la frase con un segundo de retraso.',
            pick('Responder «un tren rojo»','Mara abre un canal privado.','«Todavía lo guarda». Oyes una risa corta. Al fondo, alguien vuelve a decir «rojo».',{trust:1,privateLine:true}),
            pick('Grabar las dos voces','Conservas una prueba.','Las respiraciones son idénticas. En la segunda pista falta el ruido del túnel.',{evidence:1,recorded:true}));break;
        case 6:
          if(summary.left){
            this.current=scene('Inés · Teléfono de andén','La puerta amarilla',
              '«Soy Inés. Corrí detrás de tu tren hasta que se acabó el andén. Hay una puerta amarilla con un letrero de mantenimiento. Oigo el silbato de otro tren. ¿Me alumbras el camino?»',
              pick('Encender las balizas','UV al 65% durante 2 paradas. Ganas una aliada.','«Ya veo la escalera. Si llego a la central, te llamo». La luz del teléfono se apaga.',{lowPower:2,beacons:true,trust:1}),
              pick('Pedirle que espere','Simón se queda de guardia y evita 1 pérdida.','«Está bien. Me quedo junto al teléfono». Mientras Simón organiza la guardia, oyes cómo vuelve a pasar tu tren por su andén.',{guards:1,waiting:true}));
            break;
          }
          this.current=scene('Simón · Seguridad','Dos golpes',
            '«Hay alguien golpeando desde el armario del último vagón. Yo tengo la llave. También puedo llevar las baterías de repuesto a tu cabina. Dime adónde voy».',
            pick('Mandarlo al último vagón','Evita una desaparición futura.','Simón abre el armario. Solo hay un radio encendido y una placa con su nombre. Se queda de guardia.',{guards:1,watch:true}),
            pick('Pedirle las baterías','La luz UV consume la mitad durante 3 paradas.','Llega una caja a la cabina por la compuerta. Dentro hay una nota de tu hermana. «No confíes en mi voz».',{efficient:3,box:true}));break;
        case 11:
          this.current=scene('Vera · Canal 9','La canción del puente',
            (f.privateLine?'«El tren rojo, ¿te acuerdas?».':'Una voz de mujer tararea tres notas.')+' Es la canción que Vera inventó de niña. Te pide que conectes los altavoces para que todos la escuchen.',
            pick('Abrir los altavoces','Simón organiza una guardia. Evita 1 pérdida.','Simón completa la melodía. La voz de la radio también intenta seguirla, pero entra tarde.',{guards:1,broadcast:true}),
            pick('Pedir la última nota','Obtienes otra pista de la señal.','La voz repite las tres notas. Tú recuerdas la cuarta. Era el silbato de tu padre al volver del turno.',{evidence:1,song:true}));break;
        case 16:
          this.current=scene('Mara · Control','La vía de servicio',
            (f.recorded?'«Revisé tu grabación. La copia viene del túnel de servicio».':'«Por la vía de servicio podemos localizar al que está usando la voz de Vera».')+' Para seguir el rastro tendrás que alimentar la antena con la batería de la puerta.',
            pick('Alimentar la antena','+1 prueba · UV limitada al 65% por 2 paradas.','La señal nace en el repetidor 09. Fue desconectado hace once años, la noche del derrumbe.',{evidence:1,lowPower:2,antenna:true}),
            pick('Mantener la vía principal','UV de bajo consumo durante 3 paradas.','«Está bien. Sigue con las luces encendidas». Por un momento el cristal refleja a alguien detrás de ti.',{efficient:3}));break;
        case 22:{
          if(f.beacons||f.waiting){
            this.current=scene('Inés · Mantenimiento','La segunda vía',
              (f.beacons?'«Tus luces me trajeron a la central. Hay dos trenes con tu número en el tablero».':'«Esperé como dijiste. Llegó un tren vacío. El conductor tenía tu cara».')+' Inés puede bloquear la otra vía o dejar el circuito abierto para registrar la señal.',
              pick('Bloquear la otra vía','Un equipo queda libre para aislar a 1 intruso al final.','Inés baja la palanca. Algo sigue cruzando los sensores al otro lado del muro. «Ahora sé cuál es el tuyo».',{isolation:1,blocked:true}),
              pick('Grabar el cruce','Consigues una prueba de la copia.','El tren fantasma se detiene. Oyes tu propia voz pidiendo a Inés que suba. «Tranquilo. Ya aprendí a esperar».',{evidence:1,twin:true}));
            break;
          }
          if(summary.lost){
            this.current=scene('Simón · Interfono','El asiento 14',
              '«El registro marca '+summary.lost+' '+(summary.lost===1?'desaparición':'desapariciones')+'. Acaba de sonar el teléfono del asiento 14. Vi a su dueño desaparecer hace rato. Me está pidiendo que vaya solo».',
              pick('Pasar la llamada a Control','Mara reconoce la trampa. Ganas su confianza.','«Está leyendo el registro de pasajeros». Mara desconecta el asiento 14. El teléfono de tu cabina empieza a sonar.',{trust:1,chair:true}),
              pick('Mandar a Simón con apoyo','Evita 1 desaparición futura.','Simón levanta el auricular. En el cable cortado hay un nudo idéntico al que tu padre te enseñó de pequeño.',{guards:1,knot:true}));
            break;
          }
          const report=summary.lost?'El registro marca '+summary.lost+' desapariciones a bordo.':summary.left?'Ya quedaron '+summary.left+' personas en los andenes.':'Hasta aquí, todos los que debías recoger están a salvo.';
          this.current=scene('Simón · Interfono','La lista',
            report+' «Control pide el manifiesto. '+(f.watch?'La radio del armario está leyendo los nombres antes que yo.':'Hay nombres escritos con tu letra en una hoja que estaba en blanco.')+' ¿Les envío la lista?»',
            pick('Entregar el manifiesto','Ganas la confianza de Control.','Mara te devuelve la lista. Al pie aparece tu nombre con la fecha del derrumbe.',{trust:1,list:true}),
            pick('Enviar solo el recuento','Se asigna una guardia contra 1 desaparición.','Simón guarda los nombres y reúne a los pasajeros por parejas. Alguien sigue leyendo desde el armario.',{guards:1}));break;
        }
        case 29:
          this.current=scene('Vera · Canal 9','Una silla vacía',
            (f.broadcast?'Simón te pasa una llamada por el interfono.':'Llega una segunda llamada desde el refugio.')+' «Soy Vera. El día del derrumbe dejaron una silla vacía para papá. ¿Qué pusimos encima?»',
            pick('Contestar «su silbato»','Vera confirma tu identidad con Control.','Oyes cuatro notas, la última de metal. «Voy a esperarte junto a la salida norte».',{trust:1,whistle:true}),
            pick('Cruzar ambas llamadas','Conservas una prueba de la suplantación.','Las dos voces dicen «papá» a la vez. Una sigue hablando después de que cortas la corriente.',{evidence:1,trace:true}));break;
        case 35:
          this.current=scene('Simón · Seguridad','La llave de latón',
            (f.watch?'«La placa del armario abre un compartimento de emergencia».':f.chair||f.knot?'«Bajo el asiento 14 había una llave».':'«Encontré una llave tras el panel del último vagón».')+' Hay dos equipos y un solo fusible. Uno protege a los pasajeros ahora. El otro aísla a un intruso al llegar.',
            pick('Activar la vigilancia','Evita hasta 2 desapariciones.','Se encienden luces sobre los asientos. Por primera vez en el viaje puedes oír conversaciones normales.',{guards:2}),
            pick('Preparar el aislamiento','Retira 1 intruso al final · UV al 65% por 2 paradas.','La compuerta de cuarentena responde. Simón guarda la llave y te pide que no lo llames por radio.',{isolation:1,lowPower:2}));break;
        case 42:{
          const proof=this.evidence>=2;
          this.current=scene('Mara · Control','El turno de tu padre',
            (proof?'«Con tus pruebas ya sabemos cómo nos imita. Copia todo lo que oye por el canal nueve».':'«Con lo que tenemos no puedo demostrar quién habla por el canal nueve».')+' En la cinta del derrumbe tu padre pide que nadie abra la salida sur.',
            pick(proof?'Transmitir las pruebas':'Buscar el resto de la cinta',proof?'Control aislará a 2 intrusos al llegar.':'+1 prueba · UV al 65% por 2 paradas.',
              proof?'Mara reconoce su propia voz en la cinta. «Yo ni siquiera trabajaba aquí». Activa dos esclusas.':'Entre el ruido distingues el pitido de un tren que todavía no existía. Es el tuyo.',
              proof?{isolation:2,exposed:true}:{evidence:1,lowPower:2}),
            pick('Cerrar el canal nueve','Dos guardias protegen al pasaje.','El último sonido antes del silencio es el silbato. Los guardias pasan a comunicarse por cable.',{guards:2,silent:true}));break;
        }
        case 49:{
          const trusted=this.trust>=2,proof=this.evidence>=2;
          this.current=scene(f.silent?'Mara · Línea interna':'Mara · Control','El último desvío',
            '«Quedan dos estaciones. '+(trusted?'Vera consiguió que nos abrieran la salida norte.':'La salida norte exige una inspección manual.')+' Por el sur está el repetidor. Si lo apagas, ningún otro tren volverá a oír esa voz».',
            pick('Tomar la salida norte',trusted?'El refugio puede aislar a 2 intrusos más.':'El equipo manual puede aislar a 1 intruso más.',
              trusted?'Vera te espera con un tren de juguete en la mano. Por el canal nueve alguien vuelve a pedir paso.':'Mara envía un inspector. Las luces del acceso norte se encienden una por una.',{north:true,isolation:trusted?2:1}),
            pick('Desconectar el repetidor',proof?'Anulas la señal y proteges a 2 pasajeros.':'Anulas la señal · UV al 65% las últimas 2 paradas.',
              'El repetidor se apaga. Del otro lado del cristal, todas las bocas que estaban hablando se cierran a la vez.',
              proof?{cut:true,guards:2}:{cut:true,lowPower:2}));break;
        }
      }
      return this.current;
    }
    choose(index){
      const scene=this.current,option=scene?.options[index];
      if(!option||scene.answer)return null;
      for(const [key,value] of Object.entries(option.effect)){
        if(typeof value==='boolean')this.flags[key]=value;
        else this[key]+=value;
      }
      scene.answer=option;
      this.history.push({stop:scene.stop,title:scene.title,answer:option.label,reply:option.reply,effect:option.cost});
      return option;
    }
    get pending(){return !!this.current&&!this.current.answer;}
    get batteryCap(){return this.lowPower>0?65:100;}
    get drain(){return this.efficient>0?.5:1;}
    leave(){
      this.current=null;
      this.lowPower=Math.max(0,this.lowPower-1);this.efficient=Math.max(0,this.efficient-1);
    }
    protect(){
      if(!this.guards)return false;
      this.guards--;this.prevented++;return true;
    }
    inspect(wagons){
      for(const w of wagons){
        for(let i=w.passengers.length-1;i>=0&&this.isolation;i--){
          if(w.passengers[i].isMimic){w.passengers.splice(i,1);this.isolation--;this.savedAtGate++;}
        }
        w.hasMonster=w.passengers.some(p=>p.isMimic);
      }
    }
    ending(intruders,rescued,goal){
      if(intruders)return ['El andén cerrado','Mara bloquea el acceso al refugio. Desde el interior del tren, '+(this.flags.cut?'sin radio ni corriente, ':'')+'alguien repite con tu voz la orden de abrir.'];
      if(!rescued)return ['El último conductor','El tren llega vacío. Nadie baja. Vera deja el juguete en el banco y se sienta a esperar el siguiente.'];
      const after=this.flags.blocked?'Inés te saluda desde la torre de señales.':this.flags.twin?'Inés sigue junto al teléfono. El otro tren acaba de llegar.':rescued===goal?'Los nombres del manifiesto coinciden.':'Simón deja una silla vacía por cada nombre que falta.';
      if(this.flags.cut)return ['La cuarta nota',after+' El canal nueve sigue en silencio. Desde el andén, Vera completa la canción con el silbato de tu padre.'];
      if(this.trust>=2)return ['Salida norte',after+' Vera te abraza. En la cabina vacía, otra Vera pregunta al siguiente conductor qué había debajo de la cama.'];
      return ['El tren rojo',after+' En la garita encuentras el tren de juguete. Sus ruedas giran solas cada vez que alguien transmite por el canal nueve.'];
    }
  }
  RadioStory.stops=Object.freeze(stops);
  if(typeof module!=='undefined'&&module.exports)module.exports=RadioStory;
  else root.RadioStory=RadioStory;
})(typeof window!=='undefined'?window:globalThis);
