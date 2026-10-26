from extensions import db

class WorkflowState(db.Model):
    __tablename__ = 'workflow_states'

    id = db.Column(db.BigInteger().with_variant(db.Integer, 'sqlite'), primary_key=True, autoincrement=True)
    state_name = db.Column(db.String(100), unique=True, nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'stateName': self.state_name,
            'state_name': self.state_name,
        }

    def __repr__(self):
        return f"<WorkflowState {self.id}: {self.state_name}>"
