'use strict';
(function(root){
  const MAX_CANDIDATES=20;
  function text(value,label,required=true){if(value===undefined||value===null){if(!required)return '';throw Error(label+' қажет')}if(typeof value!=='string')throw Error(label+' мәтін болуы керек');const v=value.trim();if(required&&!v)throw Error(label+' бос болмауы керек');return v}
  function createRequest(input={}){
    const count=Number.isInteger(input.count)?input.count:5;if(count<1||count>MAX_CANDIDATES)throw Error('Ұсыныс саны 1–20 аралығында болуы керек');
    return {contractVersion:1,task:'question-suggestions',context:{topic:text(input.topic,'Тақырып'),klass:text(input.klass,'Сынып',false)},objective:text(input.objective,'Оқу мақсаты'),skill:text(input.skill,'Грамматикалық дағды'),count,privacy:{studentDataIncluded:false,teacherApprovalRequired:true}};
  }
  function toReviewPackage(payload){
    const list=Array.isArray(payload)?payload:payload&&Array.isArray(payload.questions)?payload.questions:null;
    if(!list||!list.length||list.length>MAX_CANDIDATES)throw Error('1–20 тапсырмасы бар questions тізімі қажет');
    const tasks=list.map((q,i)=>{
      const practices=Array.isArray(q.practice)?q.practice:[];
      const task={question:q.question,answers:q.answers,correct:q.correct,explanation:q.explanation||'',objective:q.objective||q.learningObjective||'',skill:q.skill||q.grammarSkill||'',practice:practices.map(p=>({prompt:p.prompt,answer:p.answer,acceptedAnswers:Array.isArray(p.acceptedAnswers)?p.acceptedAnswers:[]}))};
      const checked=root.ZerekData.validateLesson({version:1,lessonId:'review-contract',topic:'Ұсыныстарды тексеру',klass:'',words:[],reading:'',questions:[task]});
      return {line:i+1,task:checked.questions[0]};
    });
    return {contractVersion:1,requiresTeacherApproval:true,approved:false,items:tasks};
  }
  root.ZerekTaskGeneratorContract=Object.freeze({version:1,maxCandidates:MAX_CANDIDATES,createRequest,toReviewPackage});
})(window);
