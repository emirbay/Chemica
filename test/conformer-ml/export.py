"""Export the trained booster to ONNX, then compile this one tree operator
to simple JS tables for the offline web worker. No general runtime dependency.
"""
from pathlib import Path
from collections import defaultdict
import sys,json,hashlib
import numpy as np
import onnx
from onnx import helper, TensorProto
import onnxruntime as ort
import xgboost as xgb

d=Path(sys.argv[1])
out=Path('data/conformers')
config=json.loads((d/'training-summary.json').read_text())
params=json.loads((d/'blend.json').read_text())['winner']
features=config['features']
booster=xgb.Booster()
booster.load_model(d/'xgboost.json')
attributes=defaultdict(list)
def add(tree,index,field,value,mode,yes,no,missing):
    for name,v in dict(treeids=tree,nodeids=index,featureids=field,values=float(value),
                       modes=mode,truenodeids=yes,falsenodeids=no,missing_value_tracks_true=missing).items():
        attributes['nodes_'+name].append(v)
for t,raw in enumerate(booster.get_dump(dump_format='json')):
    root=json.loads(raw)
    queue=[root]
    for node in queue:
        queue.extend(node.get('children',[]))
    for n in sorted(queue,key=lambda v:v['nodeid']):
        i=n['nodeid']
        if 'leaf' in n:
            add(t,i,0,0,'LEAF',0,0,0)
            for name,value in dict(treeids=t,nodeids=i,ids=0,weights=float(n['leaf'])).items():
                attributes['target_'+name].append(value)
        else:
            add(t,i,int(n['split'][1:]),n['split_condition'],'BRANCH_LT',n['yes'],n['no'],int(n['missing']==n['yes']))

op=helper.make_node('TreeEnsembleRegressor',['features'],['preference'],domain='ai.onnx.ml',
    aggregate_function='SUM',post_transform='NONE',n_targets=1,base_values=[0.],**attributes)
graph=helper.make_graph([op],'ChemicaConformerRanker',
    [helper.make_tensor_value_info('features',TensorProto.FLOAT,[None,len(features)])],
    [helper.make_tensor_value_info('preference',TensorProto.FLOAT,[None,1])])
model=helper.make_model(graph,ir_version=8,opset_imports=[helper.make_opsetid('',17),helper.make_opsetid('ai.onnx.ml',3)])
helper.set_model_props(model,dict(features=json.dumps(features),purpose='Higher scores indicate preference within a single molecule'))
onnx.checker.check_model(model)
artifact=out/'ranker.onnx'
onnx.save(model,artifact)
# Read back the ONNX artifact. Each compiled node is either [leaf weight]
# or [feature index, split threshold, true child, false child].
net=onnx.load(artifact)
[node]=net.graph.node
attrs={a.name:helper.get_attribute_value(a) for a in node.attribute}
assert node.op_type=='TreeEnsembleRegressor' and attrs['base_values']==[0.] and attrs['aggregate_function']==b'SUM'
leaf={(t,i):v for t,i,v in zip(attrs['target_treeids'],attrs['target_nodeids'],attrs['target_weights'])}
trees=[]
for k,t in enumerate(attrs['nodes_treeids']):
    if len(trees)==t:trees.append([])
    i=attrs['nodes_nodeids'][k]
    assert i==len(trees[t])
    mode=attrs['nodes_modes'][k]
    assert mode in (b'LEAF',b'BRANCH_LT')
    trees[t].append([leaf[t,i]] if mode==b'LEAF' else [attrs['nodes_'+f][k] for f in ['featureids','values','truenodeids','falsenodeids']])
compiled=dict(features=features,trees=trees,priorWeight=params['alpha'],diversityWeight=params['beta'],
    onnxSha256=hashlib.sha256(artifact.read_bytes()).hexdigest(),
    torsionSha256=hashlib.sha256((out/'torsions.json').read_bytes()).hexdigest())
matrix=np.array([[r['features'][k] for k in features] for r in json.loads((d/'training.json').read_text())],dtype=np.float32)
options=ort.SessionOptions()
options.intra_op_num_threads=1
session=ort.InferenceSession(str(artifact),sess_options=options,providers=['CPUExecutionProvider'])
actual=session.run(None,{'features':matrix})[0].ravel()
expected=booster.inplace_predict(matrix)
np.testing.assert_allclose(actual,expected,rtol=1e-6,atol=2e-6)
(out/'ranker.json').write_text(json.dumps(compiled,separators=(',',':'))+'\n')
(d/'onnx-scores.json').write_text(json.dumps(actual.tolist()))
print(len(trees),'trees',sum(map(len,trees)),'nodes',len(actual),'XGBoost and ONNX scores, max difference',max(abs(actual-expected)))
